import { LoginDto, RegisterDto, SendOtpDto, VerifyAccountDto, } from "../dto/dto";
import {toSeconds} from "../../../pkg/utils/time";
import { AppError } from "../../../lib/error/error";
import {userAlreadyExist, userAlreadyVerified, userNotExist, userNotVerified} from "../../user/errors";
import userRepository, {UserRepository} from "../../user/repository/user.repository";
import { hashPassword } from "../utils";
import {generateOTPCode} from "../../../lib/utils/otp";
import {cacheProvider} from "../../../lib/cache/init";
import { MailjetProvider } from "../../../pkg/email/mailjet";
import {nodemailerProvider} from "../../../lib/email/init";
export class AuthService {
    private twoStepVerificationKey = '2-step-verification:'
    private sendOtpKey = 'otp:';
    private readonly userRepository: UserRepository = userRepository;
    private readonly mailProvider: MailjetProvider

    constructor() {
        this.mailProvider = nodemailerProvider
    }


    register = async (registerDto: RegisterDto) => {
        // const x = 10;
        // x = 12;//  throw Error('Assignment to constant variable');
        // 1. check user existence
        const userExist = await this.userRepository.findByEmail(registerDto.email);
        // 2. if yes, throw an error.
        if (userExist) throw userAlreadyExist;
        // 3. prepare data [hash-password]
        registerDto.password = await hashPassword(registerDto.password);
        // 4. save user into DB -> isVerified: false
        const createdUser = await this.userRepository.create(registerDto);// role: doctor
        // 5.generate and save otp into DB
        const code = generateOTPCode();

        // logger.info(code);
        // await otpRepository.createOTP({
        //   code: code,
        //   email: userData.email,
        //   expiresAt: new Date(Date.now() + toMs(5, 'minutes')),
        // });
        await cacheProvider.set(`${this.sendOtpKey}${createdUser._id.toString()}`, code, toSeconds(3, 'minutes'));
        // 6. send email verification OTP
        await this.mailProvider.send(registerDto.email, 'verification code', `<h1>Your verification code is ${code} </h1>`);
        return createdUser;
    }
    verifyAccount = async (verifyAccountDto: VerifyAccountDto) => {
        // 1. check user existence
        const user = await this.userRepository.findByEmail(verifyAccountDto.email);// {} | null
        // 1.1 if you don't exist >> error "User not exist."
        if (!user) throw userNotExist;
        // 1.2 if isVerified = true >> error "You already verified"
        if (user.isVerified === true) throw userAlreadyVerified;
        // 2. check otp validation
        // const otp = await otpRepository.getOtpByEmail(email);// {code,email} | null
        const cacheCode = await cacheProvider.get(`${this.sendOtpKey}${user._id.toString()}`);
        // 2.1 not exist into DB >> error >> "otp expired" >> resend otp
        if (!cacheCode) throw otpExpired;
        // 2.2 otp stored into DB >> code not equal code stored >> error >> 'Invalid otp'
        if (cacheCode !== verifyAccountDto.code) throw invalidCode;
        // 3. Switch your isVerified to true [update user]
        const updatedUser = await this.userRepository.update({email: verifyAccountDto.email}, {isVerified: true});
        // 4. delete otp from DB
        // await otpRepository.deleteOTPsByEmail(email);
        await cacheProvider.del(`${this.sendOtpKey}${user._id.toString()}`);

        return updatedUser;
    }

    login = async (loginDto: LoginDto) => {
        // check into cache
        const cachedAttempt = await cacheProvider.get(`${loginDto.email}:login`);
        if (cachedAttempt === '0') throw new AppError('you reach max tries', 429);
        // 1. check user existence
        const user = await userRepository.findByEmail(loginDto.email);// {} | null

        // 1.1 not exist
        if (!user) throw userNotExist;
        // 1.2 not verified
        if (user['isVerified'] === false) throw userNotVerified;
        // 2. compare password
        const match = await comparePassword(loginDto.password, user['password']);
        if (!match) throw invalidPassword;


        // 3. generate access Token
        const accessToken = generateAccessToken({id: user._id, name: user.userName});
        const refreshToken = generateRefreshToken({id: user._id, name: user.userName});

        const ttlRemaining = await cacheProvider.ttl(`${loginDto.email}:login`);
        const attempts = cachedAttempt ?? 5;
        const ttl = ttlRemaining === -2 ? toSeconds(3, 'minutes') : ttlRemaining;
        await cacheProvider.set(`${loginDto.email}:login`, String(+attempts - 1), ttl);

        return {
            accessToken, refreshToken
        }
    }
    sendOtp = async (sendOtpDto: SendOtpDto) => {
        // 1. check user existence
        const user = await this.userRepository.findByEmail(sendOtpDto.email);// {} | null
        if (!user) throw userNotExist;
        // 2. delete all old OTPs
        // await otpRepository.deleteOTPsByEmail(email);
        // 3. generate OTP and save it into DB
        const code = generateOTPCode();
        // await otpRepository.createOTP({
        //   code: code,
        //   email: email,
        //   expiresAt: Date.now() + toMs(3, 'minutes')
        // });
        await cacheProvider.set(`${this.sendOtpKey}${user._id.toString()}`, code, toSeconds(3, 'minutes'));
        // 4. send otp email
        await this.mailProvider.send(sendOtpDto.email, 'new otp', `<p>your new otp is ${code}</p>`);
    }
    loginWithCGoogle = async (idToken: string) => {
        // 1. verify idToken >> eofnasijdbgnuvseijdfbcgvhsiejfdbjebsfduhcgijbsehfijdcbgiseodbc
        const payload = await verifyGoogleToken(idToken);
        if (!payload) throw new AppError('no payload provided', 400);
        // 2. check user exists
        const user = await this.userRepository.findByEmail(payload.email as string);
        // 3. if exists >> generate token
        if (user) {
            return generateAccessToken({
                id: user._id,
                email: user.email,
            });
        }
        // 4. if not exist create user >> generate Token
        const createdUser = await this.userRepository.create({
            // _id: payload.id,
            userName: payload.name,
            email: payload.email,
            provider: Provider.GOOGLE,
            isVerified: true,
        });// 30%
        return generateAccessToken({
            id: createdUser._id,
            email: createdUser.email,
        });
    }

    refreshTokenFn = async (token: string) => {
        // validate refresh-token
        const payload = jwt.verify(token, env.jwt.refreshSecret) as IUserPayload;
        // generate access-token
        const accessToken = generateAccessToken({sub: payload.sub, userName: payload.userName});
        // generate refresh token
        const refreshToken = generateRefreshToken({sub: payload.sub, name: payload.userName});
        return {
            accessToken, refreshToken
        }
    }

}

// singleton
export default new AuthService();// authService
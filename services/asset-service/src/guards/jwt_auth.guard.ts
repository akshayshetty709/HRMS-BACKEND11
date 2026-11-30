import { Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

@Injectable()
export class JwtAuthGuard extends AuthGuard ('jwt') {
    handlerequest(err: any, user: any, info: any){
        console.log("User AuthGuard",user)
        if(err || !user){
            if(info?.name === 'TokenExpiredError'){
                throw new UnauthorizedException('Access token expired');
            }

            if(info?.name === 'JsonWebTokenError'){
                throw new UnauthorizedException('Invalid access token');
            }

            throw new UnauthorizedException('Unauthorized')
        }

        return user;
    }
}

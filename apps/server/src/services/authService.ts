import type { LoginResponse, User } from "@scheduler/shared";
import type { DataStore } from "../domain/store.js";
import { PasswordService } from "./passwordService.js";
import { TokenService } from "./tokenService.js";

export class AuthService {
  constructor(
    private readonly store: DataStore,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService
  ) {}

  async login(username: string, password: string): Promise<LoginResponse | undefined> {
    const credential = await this.store.getUserCredentialByUsername(username);
    if (!credential || !credential.user.isActive) {
      return undefined;
    }

    if (!this.passwordService.verifyPassword(password, credential.passwordHash)) {
      return undefined;
    }

    return {
      token: this.tokenService.createToken(credential.user.id),
      user: credential.user
    };
  }

  async getUserFromToken(token: string): Promise<User | undefined> {
    const payload = this.tokenService.verifyToken(token);
    if (!payload) {
      return undefined;
    }

    return this.store.getUserById(payload.sub);
  }
}

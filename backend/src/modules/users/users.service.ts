import { PositionRepository } from '../../db/repositories/PositionRepository';

export class UsersService {
    async getUserPortfolio(userId: number) {
        return PositionRepository.getUserPortfolio(userId);
    }
}

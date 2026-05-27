import { User } from '@prisma/client';

export type UserIdentifier =
  | { type: 'id'; value: string }
  | { type: 'email'; value: string }
  | { type: 'phone'; value: string };

export type SafeUser = Omit<User, 'hashedPassword'>;

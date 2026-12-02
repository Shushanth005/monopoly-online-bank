export interface Player {
  id: string;
  name: string;
  color: string;
  balance: number;
}

export interface Transaction {
  id: string;
  fromId: string; // "BANK" or player.id
  fromName: string;
  toId: string;   // "BANK" or player.id
  toName: string;
  amount: number;
  note: string;
  timestamp: number;
  reverted?: boolean;
}

export interface RoomData {
  status: "lobby" | "active";
  settings: {
    startingCash: number;
    passGoAmount: number;
    currency: string;
  };
  players?: Record<string, Player>;
  transactions?: Record<string, Transaction>;
}
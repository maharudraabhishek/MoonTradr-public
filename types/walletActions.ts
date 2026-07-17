import { Transaction } from "@solana/web3.js";

export type WalletFlowEntryPoint = "fab" | "tokenDetails" | "insufficientBalance";

export type WalletActionStatus =
  | "idle"
  | "validating"
  | "requesting_airdrop"
  | "awaiting_signature"
  | "broadcasting"
  | "confirming"
  | "success"
  | "error";

export type WalletNetwork = "devnet" | "mainnet";

export type WalletDepositNetwork = "solana";

export type WalletDepositToken = "SOL";

export type WalletSendToken = "SOL";

export type WalletActionResult = {
  signature: string;
  explorerUrl: string;
  activityLogged?: boolean;
};

export type SignSolanaTransaction = (
  transaction: Transaction,
) => Promise<Transaction>;

export type SendDevnetSolInput = {
  fromAddress: string;
  toAddress: string;
  solAmount: number;
  signTransaction: SignSolanaTransaction;
};

export type RequestDevnetSolAirdropInput = {
  address: string;
  solAmount: number;
};

export type SolanaExplorerUrlInput = {
  value: string;
  type: "address" | "tx";
  network: WalletNetwork;
};

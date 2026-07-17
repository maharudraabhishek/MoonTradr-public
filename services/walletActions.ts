/**
 * walletActions.ts - Devnet wallet action service boundary.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This service validates Solana addresses, builds explorer URLs, requests
 * devnet airdrops, and sends native SOL. It never renders UI or reads React
 * state.
 */

import {
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import { getRpcConnection, getSolanaNetwork, waitForFinalizedSignature } from "./solanaRpc";
import {
  RequestDevnetSolAirdropInput,
  SendDevnetSolInput,
  SolanaExplorerUrlInput,
} from "../types/walletActions";

const MAX_AIRDROP_SOL = 2;

export const validateSolanaAddress = (address: string): boolean => {
  try {
    const publicKey = new PublicKey(address.trim());
    return PublicKey.isOnCurve(publicKey.toBytes());
  } catch {
    return false;
  }
};

export const getSolanaExplorerUrl = ({
  value,
  type,
  network,
}: SolanaExplorerUrlInput): string => {
  const path = type === "address" ? "address" : "tx";
  const clusterQuery = network === "devnet" ? "?cluster=devnet" : "";
  return `https://explorer.solana.com/${path}/${encodeURIComponent(value)}${clusterQuery}`;
};

export const solToLamports = (solAmount: number): number => {
  const lamports = Math.round(solAmount * LAMPORTS_PER_SOL);

  if (!Number.isSafeInteger(lamports) || lamports <= 0) {
    throw new Error("Enter an amount greater than 0.");
  }

  return lamports;
};

export const getDevnetSolBalance = async (address: string): Promise<number> => {
  if (getSolanaNetwork() !== "devnet") {
    throw new Error("MoonTradr wallet actions are devnet-only for Block 5.8.");
  }

  const publicKey = new PublicKey(address);
  const lamports = await getRpcConnection().getBalance(publicKey, "confirmed");
  return lamports / LAMPORTS_PER_SOL;
};

export const requestDevnetSolAirdrop = async ({
  address,
  solAmount,
}: RequestDevnetSolAirdropInput): Promise<{ signature: string }> => {
  if (getSolanaNetwork() !== "devnet") {
    throw new Error("MoonTradr deposit funding is devnet-only.");
  }

  if (!validateSolanaAddress(address)) {
    throw new Error("Wallet not ready.");
  }

  if (solAmount <= 0 || solAmount > MAX_AIRDROP_SOL) {
    throw new Error("Choose 0.5, 1, or 2 devnet SOL.");
  }

  const signature = await getRpcConnection().requestAirdrop(
    new PublicKey(address),
    solToLamports(solAmount),
  );

  await waitForFinalizedSignature(signature);
  return { signature };
};

export const sendDevnetSol = async ({
  fromAddress,
  toAddress,
  solAmount,
  signTransaction,
}: SendDevnetSolInput): Promise<{ signature: string }> => {
  if (getSolanaNetwork() !== "devnet") {
    throw new Error("MoonTradr send is devnet-only for Block 5.8.");
  }

  if (!validateSolanaAddress(fromAddress) || !validateSolanaAddress(toAddress)) {
    throw new Error("Enter a valid Solana wallet address.");
  }

  const fromPublicKey = new PublicKey(fromAddress);
  const toPublicKey = new PublicKey(toAddress);
  const lamports = solToLamports(solAmount);
  const connection = getRpcConnection();
  const latestBlockhash = await connection.getLatestBlockhash("confirmed");
  const transaction = new Transaction({
    feePayer: fromPublicKey,
    blockhash: latestBlockhash.blockhash,
    lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
  }).add(
    SystemProgram.transfer({
      fromPubkey: fromPublicKey,
      toPubkey: toPublicKey,
      lamports,
    }),
  );
  const signedTransaction = await signTransaction(transaction);
  const signature = await connection.sendRawTransaction(signedTransaction.serialize(), {
    skipPreflight: false,
    preflightCommitment: "confirmed",
  });

  await waitForFinalizedSignature(signature);
  return { signature };
};

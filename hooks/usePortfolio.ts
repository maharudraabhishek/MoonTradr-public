/**
 * usePortfolio.ts - Hook for live Solana RPC wallet holdings.
 *
 * SOLID: Single Responsibility Principle (SRP)
 * This hook owns portfolio holdings state only. It reads Solana ownership from
 * RPC, maps token accounts into Holding contracts, aggregates summary values,
 * and exposes refresh. UI rendering stays in PortfolioScreen.
 *
 * OOP: Abstraction
 * PortfolioScreen receives Holding[] and PortfolioSummary. It does not know
 * about Solana RPC response shapes, token account parsing, lamports, or program
 * ids. Those details are hidden inside this hook.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Connection,
  LAMPORTS_PER_SOL,
  ParsedAccountData,
  PublicKey,
} from "@solana/web3.js";
import { Buffer } from "buffer";
import { Holding, PortfolioSummary } from "../types/portfolio";

type GlobalWithBuffer = typeof globalThis & { Buffer?: typeof Buffer };

const globalWithBuffer = globalThis as GlobalWithBuffer;

if (!globalWithBuffer.Buffer) {
  globalWithBuffer.Buffer = Buffer;
}

const DEFAULT_SOLANA_NETWORK = "devnet";
const DEFAULT_SOLANA_RPC_URL = "https://api.devnet.solana.com";
const SOLANA_NETWORK =
  process.env.EXPO_PUBLIC_SOLANA_NETWORK?.trim() || DEFAULT_SOLANA_NETWORK;
const SOLANA_RPC_URL =
  process.env.EXPO_PUBLIC_ALCHEMY_RPC_URL?.trim() || DEFAULT_SOLANA_RPC_URL;
const TOKEN_PROGRAM_ID = new PublicKey(
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
);
const NATIVE_SOL_ADDRESS = "So11111111111111111111111111111111111111112";

type UsePortfolioState = {
  holdings: Holding[];
  summary: PortfolioSummary;
  totalValueUsd: number;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

type ParsedTokenAmount = {
  decimals?: number;
  uiAmount?: number | null;
  uiAmountString?: string;
};

type ParsedTokenAccountInfo = {
  mint: string;
  tokenAmount: ParsedTokenAmount;
};

/**
 * getRecordValue - Safely reads a field from unknown parsed RPC data.
 *
 * WHAT it does:
 * Returns one property from a value only when it is object-like.
 *
 * WHY it exists:
 * Parsed Solana account data comes from RPC JSON and must be treated as
 * external data at runtime.
 *
 * HOW it connects to portfolio/wallet:
 * Defensive reads keep one malformed token account from breaking the wallet.
 */
const getRecordValue = (value: unknown, key: string): unknown => {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  return (value as Record<string, unknown>)[key];
};

/**
 * toFiniteNumber - Converts numeric RPC values into safe JavaScript numbers.
 *
 * WHAT it does:
 * Accepts number or numeric string and returns a finite number.
 *
 * WHY it exists:
 * Token balances can arrive as `uiAmount`, `uiAmountString`, or missing values.
 *
 * HOW it connects to portfolio/wallet:
 * The Holding amount field needs a stable number for wallet row rendering.
 */
const toFiniteNumber = (value: unknown): number => {
  const numericValue = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numericValue) ? numericValue : 0;
};

/**
 * shortMintAddress - Builds a compact fallback label from a mint address.
 *
 * WHAT it does:
 * Converts long Solana mint addresses into Ab12...Xy89 style text.
 *
 * WHY it exists:
 * Metadata and symbols are intentionally out of scope for this RPC-only step.
 *
 * HOW it connects to portfolio/wallet:
 * The user can still recognize and inspect real token ownership by mint.
 */
const shortMintAddress = (mintAddress: string): string => {
  if (mintAddress.length <= 12) {
    return mintAddress;
  }

  return `${mintAddress.slice(0, 4)}...${mintAddress.slice(-4)}`;
};

/**
 * parseTokenAccountInfo - Extracts mint and amount from parsed token data.
 *
 * WHAT it does:
 * Reads the parsed token account shape returned by getParsedTokenAccountsByOwner.
 *
 * WHY it exists:
 * The hook should map Solana RPC JSON to MoonTradr's Holding contract in one
 * isolated place.
 *
 * HOW it connects to portfolio/wallet:
 * Each parsed token account can become one wallet Holding row.
 */
const parseTokenAccountInfo = (
  data: ParsedAccountData,
): ParsedTokenAccountInfo | null => {
  const parsed = getRecordValue(data, "parsed");
  const info = getRecordValue(parsed, "info");

  if (!info || typeof info !== "object") {
    return null;
  }

  const mint = getRecordValue(info, "mint");
  const tokenAmount = getRecordValue(info, "tokenAmount");

  if (typeof mint !== "string" || !tokenAmount || typeof tokenAmount !== "object") {
    return null;
  }

  return {
    mint,
    tokenAmount: tokenAmount as ParsedTokenAmount,
  };
};

/**
 * mapParsedTokenAccountToHolding - Converts one parsed SPL token account.
 *
 * WHAT it does:
 * Creates a Holding with mint fallback labels and zero price fields.
 *
 * WHY it exists:
 * Block 4.7 replaces unavailable Birdeye wallet holdings with real ownership
 * from Solana RPC, without pretending prices are known.
 *
 * HOW it connects to portfolio/wallet:
 * Every returned Holding represents a token the connected wallet owns.
 */
const mapParsedTokenAccountToHolding = (
  parsedData: ParsedAccountData,
): Holding | null => {
  const parsedTokenAccount = parseTokenAccountInfo(parsedData);

  if (!parsedTokenAccount) {
    return null;
  }

  const mintAddress = parsedTokenAccount.mint;
  const amount = toFiniteNumber(
    parsedTokenAccount.tokenAmount?.uiAmount ??
      parsedTokenAccount.tokenAmount?.uiAmountString,
  );

  if (amount <= 0) {
    return null;
  }

  const mintLabel = shortMintAddress(mintAddress);

  return {
    address: mintAddress,
    symbol: mintLabel,
    name: `Token ${mintLabel}`,
    logoURI: null,
    amount,
    priceUsd: 0,
    valueUsd: 0,
    change24h: 0,
  };
};

/**
 * createSolHolding - Converts native lamports into a SOL Holding.
 *
 * WHAT it does:
 * Adds a native SOL row when the wallet has a non-zero SOL balance.
 *
 * WHY it exists:
 * Native SOL is not an SPL token account, but it is a real wallet holding.
 *
 * HOW it connects to portfolio/wallet:
 * The Portfolio holdings list shows both native SOL and SPL token ownership.
 */
const createSolHolding = (lamports: number): Holding | null => {
  const amount = lamports / LAMPORTS_PER_SOL;

  if (amount <= 0) {
    return null;
  }

  return {
    address: NATIVE_SOL_ADDRESS,
    symbol: "SOL",
    name: `Solana (${SOLANA_NETWORK})`,
    logoURI: null,
    amount,
    priceUsd: 0,
    valueUsd: 0,
    change24h: 0,
  };
};

/**
 * fetchRpcHoldings - Reads native SOL and SPL token holdings from Solana RPC.
 *
 * WHAT it does:
 * Creates a Connection, validates the wallet public key, fetches native SOL
 * balance, fetches parsed SPL token accounts, and maps them to Holding[].
 *
 * WHY it exists:
 * Birdeye wallet holdings are unavailable for the current API plan, so wallet
 * ownership must come from Solana RPC directly.
 *
 * HOW it connects to portfolio/wallet:
 * This is the source of truth for the Portfolio Holdings tab in Block 4.7.
 */
const fetchRpcHoldings = async (walletAddress: string): Promise<Holding[]> => {
  const connection = new Connection(SOLANA_RPC_URL, "confirmed");
  const owner = new PublicKey(walletAddress);
  const [lamports, tokenAccounts] = await Promise.all([
    connection.getBalance(owner),
    connection.getParsedTokenAccountsByOwner(owner, {
      programId: TOKEN_PROGRAM_ID,
    }),
  ]);
  const solHolding = createSolHolding(lamports);
  const tokenHoldings = tokenAccounts.value
    .map(({ account }) => {
      const data = account.data;
      return "parsed" in data ? mapParsedTokenAccountToHolding(data) : null;
    })
    .filter((holding): holding is Holding => holding !== null);

  return [solHolding, ...tokenHoldings]
    .filter((holding): holding is Holding => holding !== null)
    .sort((left, right) => {
      if (left.symbol === "SOL") {
        return -1;
      }

      if (right.symbol === "SOL") {
        return 1;
      }

      return left.name.localeCompare(right.name);
    });
};

/**
 * buildPortfolioSummary - Aggregates holdings into hero totals.
 *
 * WHAT it does:
 * Calculates total USD value and 24h movement from Holding values.
 *
 * WHY it exists:
 * The portfolio hero should still use the same summary contract, even while
 * RPC-only holdings have unknown prices and therefore zero USD value.
 *
 * HOW it connects to portfolio/wallet:
 * It keeps the wallet overview stable while pricing is deferred.
 */
const buildPortfolioSummary = (holdings: Holding[]): PortfolioSummary => {
  const totalValueUsd = holdings.reduce(
    (sum, holding) => sum + holding.valueUsd,
    0,
  );

  return {
    totalValueUsd,
    change24hUsd: 0,
    change24hPercent: 0,
    holdings,
  };
};

/**
 * usePortfolio - Fetches and manages Solana RPC holdings for one wallet.
 *
 * WHAT it does:
 * Reads native SOL and parsed SPL token accounts from the configured Solana RPC.
 *
 * WHY it exists:
 * Portfolio needs real wallet ownership, and Birdeye wallet/token_list returns
 * 401 for the current API key/plan.
 *
 * HOW it connects to portfolio/wallet:
 * The hook bridges the Privy wallet address to HoldingCard rows.
 */
export const usePortfolio = (
  walletAddress: string | null | undefined,
): UsePortfolioState => {
  const normalizedWalletAddress = walletAddress?.trim() ?? "";
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(normalizedWalletAddress));
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    if (!normalizedWalletAddress) {
      setHoldings([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const rpcHoldings = await fetchRpcHoldings(normalizedWalletAddress);
      setHoldings(rpcHoldings);
    } catch (caughtError: unknown) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Could not load holdings from Solana RPC.";

      setHoldings([]);
      setError(`Could not load holdings from Solana ${SOLANA_NETWORK} RPC. ${message}`);
    } finally {
      setLoading(false);
    }
  }, [normalizedWalletAddress]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const summary = useMemo(
    () => buildPortfolioSummary(holdings),
    [holdings],
  );

  return {
    holdings,
    summary,
    totalValueUsd: summary.totalValueUsd,
    loading,
    error,
    refresh,
  };
};

import React, { useState } from "react";
import { ref, update } from "firebase/database";
import { QRCodeSVG } from "qrcode.react";
import { Landmark, Play, RotateCcw, ArrowRight, Sparkles } from "lucide-react";
import { db } from "../firebase";
import { Player, RoomData, Transaction } from "../types";
import { executeTransfer, revertTransaction } from "../utils/bankEngine";
import { KeypadModal } from "./KeypadModal";

interface BankerViewProps {
  roomCode: string;
  room: RoomData;
}

export const BankerView: React.FC<BankerViewProps> = ({ roomCode, room }) => {
  const [selectedRecipient, setSelectedRecipient] = useState<Player | null>(null);

  const players = Object.values(room.players || {});
  const transactions = Object.values(room.transactions || {}).sort(
    (a, b) => b.timestamp - a.timestamp
  );
  const joinUrl = `${window.location.origin}?room=${roomCode}`;
  const { currency, startingCash, passGoAmount } = room.settings;

  const handleStartGame = async () => {
    if (players.length < 2) return;
    const updates: Record<string, unknown> = {
      [`rooms/${roomCode}/status`]: "active",
    };
    players.forEach((p) => {
      updates[`rooms/${roomCode}/players/${p.id}/balance`] = startingCash;
    });
    await update(ref(db), updates);
  };

  const handlePassGo = async (player: Player) => {
    await executeTransfer(
      roomCode,
      { id: "BANK", name: "The Bank" },
      { id: player.id, name: player.name },
      passGoAmount,
      "Passed GO"
    );
  };

  return (
    <div className="min-h-screen bg-black p-6">
      {/* Top Bar */}
      <header className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-5 mb-6">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-400 border border-emerald-500/20">
            <Landmark className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Central Bank</h1>
            <p className="text-sm text-zinc-400">
              Room Code: <span className="font-mono font-bold text-emerald-400 text-base">{roomCode}</span>
            </p>
          </div>
        </div>

        {room.status === "lobby" && (
          <button
            onClick={handleStartGame}
            disabled={players.length < 2}
            className="flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 font-bold text-white disabled:opacity-40 hover:bg-emerald-500 transition"
          >
            <Play className="w-5 h-5" />
            Start Game ({players.length} Players)
          </button>
        )}
      </header>

      <main className="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left / Center: Players Grid or QR Lobby */}
        <div className="lg:col-span-2 space-y-6">
          {room.status === "lobby" && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6 flex flex-col sm:flex-row items-center gap-6">
              <div className="rounded-xl bg-white p-3">
                <QRCodeSVG value={joinUrl} size={140} />
              </div>
              <div>
                <h2 className="text-xl font-bold mb-1">Scan to Join Game</h2>
                <p className="text-sm text-zinc-400 mb-3">
                  Players can scan this QR code on their phones or visit{" "}
                  <span className="text-zinc-200 underline">{window.location.origin}</span> and enter code{" "}
                  <strong className="text-emerald-400">{roomCode}</strong>.
                </p>
                <p className="text-xs text-zinc-500">
                  Starting Cash: {currency}{startingCash.toLocaleString()} • Pass GO: +{currency}{passGoAmount}
                </p>
              </div>
            </div>
          )}

          {/* Players Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {players.map((player) => (
              <div
                key={player.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="h-4 w-4 rounded-full"
                      style={{ backgroundColor: player.color }}
                    />
                    <span className="text-lg font-bold">{player.name}</span>
                  </div>
                  <span className="text-2xl font-mono font-bold text-emerald-400">
                    {currency}
                    {player.balance.toLocaleString()}
                  </span>
                </div>

                {room.status === "active" && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-900">
                    <button
                      onClick={() => handlePassGo(player)}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 py-2.5 text-sm font-semibold text-amber-300 hover:bg-amber-500/25 transition"
                    >
                      <Sparkles className="w-4 h-4" />
                      Pass GO (+{currency}{passGoAmount})
                    </button>
                    <button
                      onClick={() => setSelectedRecipient(player)}
                      className="rounded-xl bg-emerald-600/20 border border-emerald-500/30 py-2.5 text-sm font-semibold text-emerald-300 hover:bg-emerald-600/30 transition"
                    >
                      Pay Player
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Right: Live Transaction Ledger */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 flex flex-col h-[75vh]">
          <h2 className="text-lg font-bold mb-4">Live Ledger</h2>
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {transactions.length === 0 && (
              <p className="text-sm text-zinc-500 text-center mt-10">No transactions yet.</p>
            )}
            {transactions.map((tx: Transaction) => (
              <div
                key={tx.id}
                className={`rounded-xl border p-3 text-sm ${
                  tx.reverted
                    ? "border-zinc-900 bg-zinc-950/50 opacity-40 line-through"
                    : "border-zinc-800 bg-black"
                }`}
              >
                <div className="flex items-center justify-between font-medium">
                  <span className="flex items-center gap-1.5 text-zinc-200">
                    {tx.fromName} <ArrowRight className="w-3.5 h-3.5 text-zinc-500" /> {tx.toName}
                  </span>
                  <span className="font-mono font-bold text-emerald-400">
                    {currency}{tx.amount.toLocaleString()}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-zinc-500">
                  <span>{tx.note}</span>
                  {!tx.reverted && (
                    <button
                      onClick={() => revertTransaction(roomCode, tx)}
                      className="flex items-center gap-1 text-zinc-400 hover:text-red-400"
                    >
                      <RotateCcw className="w-3 h-3" /> Undo
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Banker Pay Player Modal */}
      {selectedRecipient && (
        <KeypadModal
          title={`Bank → ${selectedRecipient.name}`}
          subtitle="Send funds from the Central Bank"
          currency={currency}
          onClose={() => setSelectedRecipient(null)}
          onConfirm={async (amount, note) => {
            await executeTransfer(
              roomCode,
              { id: "BANK", name: "The Bank" },
              { id: selectedRecipient.id, name: selectedRecipient.name },
              amount,
              note || "Bank Payout"
            );
            setSelectedRecipient(null);
          }}
        />
      )}
    </div>
  );
};
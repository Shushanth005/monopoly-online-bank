import React, { useState } from "react";
import { Landmark, Wallet, LogOut } from "lucide-react";
import { Player, RoomData } from "../types";
import { executeTransfer } from "../utils/bankEngine";
import { KeypadModal } from "./KeypadModal";

interface PlayerWalletViewProps {
  roomCode: string;
  room: RoomData;
  playerId: string;
  onLeaveGame: () => void;
}

export const PlayerWalletView: React.FC<PlayerWalletViewProps> = ({
  roomCode,
  room,
  playerId,
  onLeaveGame,
}) => {
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);

  const me = room.players?.[playerId];
  const otherPlayers = Object.values(room.players || {}).filter((p) => p.id !== playerId);
  const { currency } = room.settings;

  if (!me) {
    return <div className="p-6 text-center text-zinc-400">Loading wallet...</div>;
  }

  const handleLeave = () => {
    if (window.confirm("Leave this game wallet? You will have to rejoin as a new player if you leave.")) {
      onLeaveGame();
    }
  };

  return (
    <div className="min-h-screen bg-black p-4 pb-10 max-w-md mx-auto">
      {/* Balance Card */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6 mb-6">
        <div className="flex items-center justify-between text-zinc-400 text-sm mb-2">
          <span className="flex items-center gap-2 font-medium text-white">
            <span className="h-3 w-3 rounded-full" style={{ backgroundColor: me.color }} />
            {me.name}
          </span>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <Wallet className="w-4 h-4" /> {roomCode}
            </span>
            <button
              onClick={handleLeave}
              title="Leave Room"
              className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-900 hover:text-red-400 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="text-4xl font-mono font-bold text-emerald-400 mt-2">
          {currency}
          {me.balance.toLocaleString()}
        </div>
      </div>

      {room.status === "lobby" ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-center text-zinc-400">
          Waiting for the Banker on the laptop to start the game...
        </div>
      ) : (
        <>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3">
            Tap to Pay
          </h2>

          {/* Pay Bank Button */}
          <button
            onClick={() => setTarget({ id: "BANK", name: "The Bank" })}
            className="w-full mb-3 flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4 text-left active:scale-[0.99] transition"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-emerald-500/20 p-2.5 text-emerald-400">
                <Landmark className="w-6 h-6" />
              </div>
              <div>
                <div className="font-bold text-white">The Bank</div>
                <div className="text-xs text-zinc-400">Buy property, taxes, fines</div>
              </div>
            </div>
            <span className="text-xs font-semibold text-emerald-400">PAY →</span>
          </button>

          {/* Other Players Grid */}
          <div className="grid grid-cols-2 gap-3">
            {otherPlayers.map((p: Player) => (
              <button
                key={p.id}
                onClick={() => setTarget({ id: p.id, name: p.name })}
                className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-left active:scale-[0.98] hover:border-zinc-700 transition"
              >
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="font-bold text-white truncate">{p.name}</span>
                </div>
                <div className="text-sm font-mono text-zinc-400">
                  {currency}
                  {p.balance.toLocaleString()}
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Manual Keypad Modal */}
      {target && (
        <KeypadModal
          title={`Pay ${target.name}`}
          maxAmount={me.balance}
          currency={currency}
          onClose={() => setTarget(null)}
          onConfirm={async (amount, note) => {
            await executeTransfer(
              roomCode,
              { id: me.id, name: me.name },
              target,
              amount,
              note || (target.id === "BANK" ? "Paid Bank" : "Rent / Trade")
            );
            setTarget(null);
          }}
        />
      )}
    </div>
  );
};
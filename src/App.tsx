import React, { useEffect, useState } from "react";
import { ref, onValue, set, push } from "firebase/database";
import { db } from "./firebase";
import { RoomData } from "./types";
import { BankerView } from "./components/BankerView";
import { PlayerWalletView } from "./components/PlayerWalletView";

const COLORS = ["#EF4444", "#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899", "#06B6D4", "#F97316"];

export default function App() {
  const [role, setRole] = useState<"home" | "bank" | "player">("home");
  const [roomCode, setRoomCode] = useState("");
  const [playerId, setPlayerId] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [selectedColor, setSelectedColor] = useState(COLORS[0]);
  const [currency, setCurrency] = useState("$");
  const [startingCash, setStartingCash] = useState(1500);
  const [passGoAmount, setPassGoAmount] = useState(200);
  const [roomData, setRoomData] = useState<RoomData | null>(null);
  const [isInviteMode, setIsInviteMode] = useState(false);

  // Detect QR scan (?room=ABCD) or phone screen width
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("room");
    const isMobileScreen = window.innerWidth < 768;

    if (code) {
      setRoomCode(code.toUpperCase());
      setIsInviteMode(true);
    } else if (isMobileScreen) {
      setIsInviteMode(true);
    }
  }, []);

  // Subscribe to room updates
  useEffect(() => {
    if (!roomCode || role === "home") return;
    const roomRef = ref(db, `rooms/${roomCode}`);
    return onValue(roomRef, (snapshot) => {
      if (snapshot.exists()) setRoomData(snapshot.val());
    });
  }, [roomCode, role]);

  const handleHostBank = async () => {
    const code = Math.random().toString(36).substring(2, 6).toUpperCase();
    const initialRoom: RoomData = {
      status: "lobby",
      settings: { startingCash, passGoAmount, currency },
    };
    await set(ref(db, `rooms/${code}`), initialRoom);
    setRoomCode(code);
    setRole("bank");
  };

  const handleJoinGame = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = roomCode.trim().toUpperCase();
    if (!cleanCode || !playerName.trim()) return;

    const playersRef = ref(db, `rooms/${cleanCode}/players`);
    const newPlayerRef = push(playersRef);
    const pid = newPlayerRef.key!;

    await set(newPlayerRef, {
      id: pid,
      name: playerName.trim(),
      color: selectedColor,
      balance: 0,
    });

    setRoomCode(cleanCode);
    setPlayerId(pid);
    setRole("player");
  };

  if (role === "bank" && roomData) {
    return <BankerView roomCode={roomCode} room={roomData} />;
  }

  if (role === "player" && roomData) {
    return <PlayerWalletView roomCode={roomCode} room={roomData} playerId={playerId} />;
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Monopoly Digital Bank</h1>
          <p className="text-sm text-zinc-400 mt-1">
            {isInviteMode ? "Join Game Wallet" : "Laptop Central Bank + Phone Wallets"}
          </p>
        </div>

        {/* Host Laptop Section — hidden when scanned via QR or opened on phone */}
        {!isInviteMode && (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-4">
            <h2 className="font-bold text-lg text-emerald-400">Host Bank (Laptop)</h2>
            <div className="grid grid-cols-3 gap-2 text-sm">
              <div>
                <label className="text-xs text-zinc-400">Currency</label>
                <input
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400">Start Cash</label>
                <input
                  type="number"
                  value={startingCash}
                  onChange={(e) => setStartingCash(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400">Pass GO</label>
                <input
                  type="number"
                  value={passGoAmount}
                  onChange={(e) => setPassGoAmount(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-white"
                />
              </div>
            </div>
            <button
              onClick={handleHostBank}
              className="w-full rounded-xl bg-emerald-600 py-3 font-bold text-white hover:bg-emerald-500 transition"
            >
              Create Bank Room
            </button>
          </div>
        )}

        {/* Join Player Section — Vertical layout */}
        <form onSubmit={handleJoinGame} className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-4">
          <h2 className="font-bold text-lg text-white">Join as Player</h2>

          <div className="space-y-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Room Code</label>
              <input
                placeholder="e.g. ABCD"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                maxLength={4}
                required
                className="w-full rounded-lg border border-zinc-800 bg-black px-3.5 py-3 font-mono text-lg uppercase tracking-widest text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Player Name</label>
              <input
                placeholder="Enter your name"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                required
                className="w-full rounded-lg border border-zinc-800 bg-black px-3.5 py-3 text-base text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-1">
            <span className="block text-xs text-zinc-400 mb-2">Token Color</span>
            <div className="flex justify-between gap-2">
              {COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setSelectedColor(c)}
                  className={`h-8 w-8 rounded-full transition ${
                    selectedColor === c ? "ring-2 ring-white scale-110" : "opacity-60"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-600 py-3.5 font-bold text-white hover:bg-emerald-500 transition"
          >
            Join Wallet
          </button>
        </form>
      </div>
    </div>
  );
}
import React, { useEffect, useState } from "react";
import { ref, onValue, set, push, get } from "firebase/database";
import { db } from "./firebase";
import { RoomData } from "./types";
import { BankerView } from "./components/BankerView";
import { PlayerWalletView } from "./components/PlayerWalletView";

const COLORS = ["#EF4444", "#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899", "#06B6D4", "#F97316"];
const SESSION_KEY = "monopoly_bank_session_v1";

interface SavedSession {
  role: "bank" | "player";
  roomCode: string;
  playerId?: string;
}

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
  const [isRestoring, setIsRestoring] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const saveSession = (session: SavedSession | null) => {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  };

  const exitToHome = (message?: string) => {
    saveSession(null);
    setRole("home");
    setRoomData(null);
    setPlayerId("");
    if (message) setStatusMessage(message);
  };

  // 1. Restore saved session on load / refresh, or detect QR invite link
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get("room")?.trim().toUpperCase();
    const isMobileScreen = window.innerWidth < 768;

    const rawSaved = localStorage.getItem(SESSION_KEY);
    if (rawSaved) {
      try {
        const parsed: SavedSession = JSON.parse(rawSaved);
        // Restore if URL has no conflicting room code, or matches saved room code
        if (parsed.roomCode && (!urlRoom || urlRoom === parsed.roomCode)) {
          setRoomCode(parsed.roomCode);
          if (parsed.playerId) setPlayerId(parsed.playerId);
          setRole(parsed.role);
          setIsRestoring(false);
          return;
        }
      } catch {
        localStorage.removeItem(SESSION_KEY);
      }
    }

    if (urlRoom) {
      setRoomCode(urlRoom);
      setIsInviteMode(true);
    } else if (isMobileScreen) {
      setIsInviteMode(true);
    }
    setIsRestoring(false);
  }, []);

  // 2. Keep URL synced with active room & prevent accidental Back-button exit
  useEffect(() => {
    if (role === "home" || !roomCode) return;

    const url = new URL(window.location.href);
    url.searchParams.set("room", roomCode);
    window.history.replaceState({ inGame: true }, "", url.toString());

    // Push a guard state so pressing phone Back button stays in the wallet
    window.history.pushState({ inGame: true }, "", url.toString());
    const handlePopState = () => {
      window.history.pushState({ inGame: true }, "", url.toString());
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [role, roomCode]);

  // 3. Subscribe to live room updates & handle deleted rooms or kicked players
  useEffect(() => {
    if (!roomCode || role === "home") return;
    const roomRef = ref(db, `rooms/${roomCode}`);

    return onValue(roomRef, (snapshot) => {
      if (!snapshot.exists()) {
        exitToHome("Room was closed or does not exist.");
        return;
      }

      const data: RoomData = snapshot.val();

      // If this device is a player, verify they haven't been kicked by the Banker
      if (role === "player" && playerId && !data.players?.[playerId]) {
        exitToHome("You were removed from the game by the Banker.");
        return;
      }

      setRoomData(data);
    });
  }, [roomCode, role, playerId]);

  const handleHostBank = async () => {
    setStatusMessage(null);
    const code = Math.random().toString(36).substring(2, 6).toUpperCase();
    const initialRoom: RoomData = {
      status: "lobby",
      settings: { startingCash, passGoAmount, currency },
    };
    await set(ref(db, `rooms/${code}`), initialRoom);
    setRoomCode(code);
    setRole("bank");
    saveSession({ role: "bank", roomCode: code });
  };

  const handleJoinGame = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const cleanCode = roomCode.trim().toUpperCase();
    if (!cleanCode || !playerName.trim()) return;

    // Verify room exists before creating a player entry
    const roomSnap = await get(ref(db, `rooms/${cleanCode}`));
    if (!roomSnap.exists()) {
      setStatusMessage(`Room "${cleanCode}" not found. Check the code on the laptop.`);
      return;
    }

    const roomVal: RoomData = roomSnap.val();
    const initialBalance = roomVal.status === "active" ? roomVal.settings.startingCash : 0;

    const playersRef = ref(db, `rooms/${cleanCode}/players`);
    const newPlayerRef = push(playersRef);
    const pid = newPlayerRef.key!;

    await set(newPlayerRef, {
      id: pid,
      name: playerName.trim(),
      color: selectedColor,
      balance: initialBalance,
    });

    setRoomCode(cleanCode);
    setPlayerId(pid);
    setRole("player");
    saveSession({ role: "player", roomCode: cleanCode, playerId: pid });
  };

  if (isRestoring || (role !== "home" && !roomData)) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center text-zinc-400">
        Reconnecting to room...
      </div>
    );
  }

  if (role === "bank" && roomData) {
    return (
      <BankerView
        roomCode={roomCode}
        room={roomData}
        onExitBank={() => exitToHome()}
      />
    );
  }

  if (role === "player" && roomData) {
    return (
      <PlayerWalletView
        roomCode={roomCode}
        room={roomData}
        playerId={playerId}
        onLeaveGame={() => exitToHome()}
      />
    );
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

        {statusMessage && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-950/30 px-4 py-3 text-sm text-amber-200 text-center">
            {statusMessage}
          </div>
        )}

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
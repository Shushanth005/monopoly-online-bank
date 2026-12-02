import { ref, runTransaction, push, set } from "firebase/database";
import { db } from "../firebase";
import { Transaction } from "../types";

export async function executeTransfer(
  roomCode: string,
  from: { id: string; name: string },
  to: { id: string; name: string },
  amount: number,
  note: string
) {
  if (amount <= 0 || from.id === to.id) return;

  // 1. Deduct from sender if not BANK
  if (from.id !== "BANK") {
    const senderRef = ref(db, `rooms/${roomCode}/players/${from.id}/balance`);
    const result = await runTransaction(senderRef, (currentBalance) => {
      if (currentBalance === null || currentBalance < amount) {
        return; // Abort transaction if insufficient funds
      }
      return currentBalance - amount;
    });
    if (!result.committed) {
      throw new Error("Insufficient funds");
    }
  }

  // 2. Credit recipient if not BANK
  if (to.id !== "BANK") {
    const recipientRef = ref(db, `rooms/${roomCode}/players/${to.id}/balance`);
    await runTransaction(recipientRef, (currentBalance) => {
      return (currentBalance || 0) + amount;
    });
  }

  // 3. Log transaction
  const txListRef = ref(db, `rooms/${roomCode}/transactions`);
  const newTxRef = push(txListRef);
  const txData: Transaction = {
    id: newTxRef.key!,
    fromId: from.id,
    fromName: from.name,
    toId: to.id,
    toName: to.name,
    amount,
    note: note || "Transfer",
    timestamp: Date.now(),
    reverted: false,
  };
  await set(newTxRef, txData);
}

export async function revertTransaction(roomCode: string, tx: Transaction) {
  if (tx.reverted) return;

  // Reverse the flow: credit original sender, debit original receiver
  if (tx.fromId !== "BANK") {
    const origSenderRef = ref(db, `rooms/${roomCode}/players/${tx.fromId}/balance`);
    await runTransaction(origSenderRef, (bal) => (bal || 0) + tx.amount);
  }
  if (tx.toId !== "BANK") {
    const origReceiverRef = ref(db, `rooms/${roomCode}/players/${tx.toId}/balance`);
    await runTransaction(origReceiverRef, (bal) => Math.max(0, (bal || 0) - tx.amount));
  }

  await set(ref(db, `rooms/${roomCode}/transactions/${tx.id}/reverted`), true);
}
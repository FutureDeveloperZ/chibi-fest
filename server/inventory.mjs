import { MongoClient } from "mongodb";
import { catalog } from "./catalog.mjs";

let client;

function database() {
  const uri = process.env.MONGODB_URI ?? process.env.MONGO_URI;
  if (!uri) throw new Error("Missing MongoDB configuration");
  if (!client) {
    const options = { serverSelectionTimeoutMS: 4500, maxPoolSize: 8 };
    const { MONGODB_USER: username, MONGODB_PASSWORD: password } = process.env;
    if (username && password && uri.startsWith("mongodb://") && !uri.includes("@")) {
      options.auth = { username, password };
    }
    client = new MongoClient(uri, options);
  }
  return client.db(process.env.MONGODB_DB ?? process.env.MONGODB_DATABASE ?? "enikk");
}

export async function getRoster(discordUserId) {
  if (typeof discordUserId !== "string" || !/^\d{17,20}$/.test(discordUserId)) {
    throw Object.assign(new Error("A verified Discord user is required."), { statusCode: 401 });
  }
  let banned;
  let inventory;
  try {
    const db = database();
    [banned, inventory] = await Promise.all([
      db.collection("bans").findOne({ userId: discordUserId }, { projection: { _id: 1 } }),
      db.collection("wishInventories").findOne({ _id: discordUserId }, { projection: { _id: 0, units: 1 } }),
    ]);
  } catch (cause) {
    throw Object.assign(new Error("Enikk inventory is unavailable. Try again shortly.", { cause }), { statusCode: 503 });
  }
  const owners = (process.env.OWNER_IDS ?? "").split(",").map(id => id.trim());
  if (banned && !owners.includes(discordUserId)) {
    throw Object.assign(new Error("You are banned from using Enikk."), { statusCode: 403 });
  }
  return catalog.map(entry => {
    const value = entry.wishId === null ? 0 : inventory?.units?.[entry.wishId];
    const copies = Number.isSafeInteger(value) && value > 0 ? value : 0;
    return { ...entry, copies, owned: copies > 0 };
  });
}

export async function closeInventory() {
  const closing = client;
  client = undefined;
  await closing?.close();
}

import noble, { Peripheral } from "@stoprocent/noble";
import RoninPacket from "./packet";

// BLE UUIDs
const SERVICES = {
  FTMS: "1826", // Fitness Machine Service (Standard)
  WAHOO: "a026", // Wahoo Custom Service (Legacy/Advanced)
};

const CHARS = {
  INDOOR_BIKE_DATA: "2ad2", // Standard FTMS Data (Speed, Cadence, Power)
  POWER_MEASUREMENT: "2a63", // Cycling Power Service (Alternative)
};

console.log(`
  RONIN v0.1
  [Scanning for Masterless Equipment...]
`);

noble.on("stateChange", async (state) => {
  if (state === "poweredOn") {
    console.log("⚡ Bluetooth active. Hunting for Kickr...");
    // We scan for everything to be safe, but you can pass [SERVICES.FTMS] to filter
    await noble.startScanningAsync([], false);
  } else {
    console.log("💀 Bluetooth is dead. Check permissions.");
    noble.stopScanning();
  }
});

noble.on("discover", async (peripheral) => {
  const name = peripheral.advertisement.localName || "Unknown";

  // Filter: Look for "KICKR" or devices advertising FTMS
  const isKickr = name.toUpperCase().includes("KICKR");
  const hasFTMS = peripheral.advertisement.serviceUuids.includes(SERVICES.FTMS);

  if (isKickr || hasFTMS) {
    console.log(`\n🎯 TARGET ACQUIRED: ${name} [${peripheral.id}]`);
    console.log(`   RSSI: ${peripheral.rssi}`);

    // Stop scanning so we can connect
    await noble.stopScanningAsync();

    connectToTarget(peripheral);
  }
});

async function connectToTarget(peripheral: Peripheral) {
  try {
    console.log("⚔️  Engaging connection...");
    await peripheral.connectAsync();
    console.log("✅ Connected.");

    console.log("🔍 Discovering Services...");
    const { characteristics } =
      await peripheral.discoverSomeServicesAndCharacteristicsAsync(
        [SERVICES.FTMS], // We only care about FTMS for now
        [CHARS.INDOOR_BIKE_DATA],
      );

    const dataChar = characteristics.find(
      (c) => c.uuid === CHARS.INDOOR_BIKE_DATA,
    );

    if (dataChar) {
      console.log("📡 Subscribing to Telemetry...");

      dataChar.subscribe((err) => {
        if (err) console.error("❌ Subscription failed:", err);
      });

      dataChar.on("data", parseIndoorBikeData);
    } else {
      console.log("⚠️  FTMS Data Characteristic not found. Try Wahoo Service?");
    }
  } catch (err) {
    console.error("❌ Connection Failed:", err);
  }
}

// Parse the binary FTMS packet (Little Endian)
// Note: This is a simplified parser. Real FTMS flags are complex.
function parseIndoorBikeData(data: Buffer) {
  const packet = new RoninPacket(data);
  console.log(packet.toJSON());
}

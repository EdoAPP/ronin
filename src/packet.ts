class RoninPacket {
  private buffer: Buffer;
  private data: {
    speed: number; // km/h
    cadence: number; // rpm
    power: number; // watts
  };

  constructor(buffer: Buffer) {
    this.buffer = buffer;
    this.data = {
      speed: 0, // km/h
      cadence: 0, // rpm
      power: 0, // watts
    };
    this.parse();
  }
  // 44005d033a001800
  private parse() {
    const flags = this.buffer.readUInt16LE(0);

    // Bit position | Value | What it controls
    // 0	1	More Data
    // 1	2	Avg Speed Present
    // 2	4	Instant Cadence Present
    // 3	8	Avg Cadence Present
    // 4	16	Total Distance Present
    // 5	32	Resistance Level Present
    // 6	64	Instant Power Present
    // 7	128	Avg Power Present
    const cadanceMask = 1 << 2;
    const powerMask = 1 << 6;

    const hasCadence = flags & cadanceMask;
    const hasPower = flags & powerMask;

    const rawSpeed = this.buffer.readUInt16LE(2);
    this.data.speed = rawSpeed / 100;

    let offset = 4; // Start checking optional fields after speed

    if (hasCadence) {
      // FTMS Spec says unit is 0.5 rpm, but Wahoo often sends 1 rpm integers.
      // Based on logs (0x3a = 58), it looks like raw 1 RPM.
      // We will assume 1 RPM for now.
      const rawCadence = this.buffer.readUInt16LE(offset);
      this.data.cadence = rawCadence;
      offset += 2;
    }

    // 4. Parse Power (If present)
    if (hasPower) {
      const rawPower = this.buffer.readInt16LE(offset);
      this.data.power = rawPower;
      offset += 2;
    }
  }

  toJSON() {
    return this.data;
  }
}

export default RoninPacket;

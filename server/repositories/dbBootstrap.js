import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openSqliteDatabase } from './sqliteClient.js';
import { hashPassword } from '../utils/password.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

export const DEFAULT_DB_PATH = path.join(ROOT_DIR, 'data', 'labgear.sqlite');

const ADDITIONAL_MSA_EQUIPMENT = [
  ['EMB-104', 'STM32F103C8T6 "Blue Pill" Development Board Kit', 'Embedded Systems', 'Lab B204', 'ARM Cortex-M3 72MHz, 64KB Flash, 20KB SRAM, CAN/USART/SPI/I2C, includes ST-LINK V2 USB programmer & header pins', 25, 25],
  ['EMB-105', 'STM32F411CEU6 "Black Pill" WeAct V3.1 Board Kit', 'Embedded Systems', 'Lab B204', 'ARM Cortex-M4F 100MHz with FPU, 512KB Flash, 128KB SRAM, USB-C DFU bootloader + ST-LINK V2 dongle', 20, 20],
  ['EMB-106', 'Arduino Uno R3 & Mega 2560 Starter Pack', 'Embedded Systems', 'Lab B205', 'ATmega328P + ATmega2560 boards, USB-B cables, 830-tie solderless breadboard, 16x2 I2C LCD module', 30, 30],
  ['EMB-107', 'Raspberry Pi 4 Model B (8GB) Complete Lab Kit', 'Embedded Systems', 'Lab B205', 'Broadcom BCM2711 quad-core Cortex-A72, 64GB microSD, official 5.1V/3A USB-C PSU, micro-HDMI & heatsink case', 10, 10],
  ['EMB-108', 'TI Tiva-C TM4C123GXL LaunchPad Evaluation Kit', 'Embedded Systems', 'Lab B204', 'ARM Cortex-M4F 80MHz, dual 12-bit ADC, CAN/PWM/UART, Keil uVision & Code Composer Studio lab board', 15, 15],
  ['ELC-204', 'Precision Metal-Film Resistor Assortment Box (600 pcs)', 'Electronics', 'Lab A102', '1/4W 1% tolerance E24 values: 10, 47, 100, 220, 330, 470, 1k, 2.2k, 4.7k, 10k, 47k, 100k, 1M Ohm sorted drawer', 40, 40],
  ['ELC-205', 'Ceramic & Electrolytic Capacitor + Inductor Passive Kit', 'Electronics', 'Lab A102', '10pF-100nF ceramic disc/MLCC, 1uF-1000uF 25V radial electrolytic capacitors, 10uH-10mH axial inductors', 30, 30],
  ['ELC-206', 'Analog Semiconductor Kit (Op-Amps, 555, BJTs & MOSFETs)', 'Electronics', 'Lab A102', 'LM741, LM358 & TL072 op-amps, NE555 timers, 2N2222/BC547/2N3906 BJTs, IRF540N/IRLZ44N MOSFETs, 1N4007 & Zener diodes', 35, 35],
  ['ELC-207', '74HCxx Digital Logic Gates & Breadboard Wiring Kit', 'Electronics', 'Lab A104', '74HC00, 74HC04, 74HC08, 74HC32, 74HC86, 74HC74, 74HC595 ICs + dual 830-point breadboards & M-M/M-F/F-F jumper wires', 30, 30],
  ['ELC-208', 'Potentiometers, Pushbuttons, LEDs & 7-Segment Pack', 'Electronics', 'Lab A104', '1k/10k/100k Ohm trimpots, KY-040 rotary encoder, tactile switches, 5mm RGB/Red/Green/Yellow LEDs, 7-segment displays & buzzers', 28, 28],
  ['ELC-209', 'Fluke 117 True-RMS Digital Multimeter & Probe Set', 'Electronics', 'Lab A102', '600V AC/DC True-RMS multimeter, capacitance/frequency/continuity test, banana-to-alligator & IC hook leads', 14, 14],
  ['NET-303', 'ESP8266 NodeMCU & LoRa SX1278 Wireless Telemetry Pair', 'Networking', 'Lab C301', '2x NodeMCU Wi-Fi boards + 2x 433MHz Ra-02 SX1278 LoRa SPI transceivers with antennas for IoT telemetry', 16, 16],
  ['NET-304', 'RJ45 Crimping, Cat6 Patch & Cisco Console Toolkit', 'Networking', 'Lab C301', 'Modular RJ45/RJ11 crimper, UTP cable continuity tester, FTDI USB-to-RJ45 console cable & Cat6 plugs', 12, 12],
  ['ROB-403', 'MSA Multi-Sensor, Motor Driver & Servo Mechatronics Kit', 'Robotics', 'Lab D110', 'HC-SR04 ultrasonic, MPU-6050 IMU, DHT22 sensor, IR line array, L298N H-bridge, SG90/MG996R servos & NEMA-17 stepper', 18, 18],
];

const SEED_ACCOUNTS = [
  {
    username: 'tech.ahmed',
    displayName: 'Ahmed Mostafa (Lab Technician)',
    role: 'staff',
    studentId: '',
    email: 'ahmed.mostafa@msa.edu.eg',
    passwordEnv: 'LABGEAR_STAFF_PASS_AHMED',
    defaultSecret: 'LabStaff2026!',
  },
  {
    username: 'tech.sara',
    displayName: 'Sara Ibrahim (Senior Lab Engineer)',
    role: 'staff',
    studentId: '',
    email: 'sara.ibrahim@msa.edu.eg',
    passwordEnv: 'LABGEAR_STAFF_PASS_SARA',
    defaultSecret: 'LabStaff2026!',
  },
  {
    username: 'student.ramy',
    displayName: 'Ramy Emad Adel (Student)',
    role: 'student',
    studentId: '241897',
    email: 'ramy.emad1@msa.edu.eg',
    passwordEnv: 'LABGEAR_STUDENT_PASS_RAMY',
    defaultSecret: 'Student2026!',
  },
];

export function bootstrapDatabase(dbPath = DEFAULT_DB_PATH, { reset = false } = {}) {
  const dir = path.dirname(dbPath);
  if (dbPath !== ':memory:') {
    fs.mkdirSync(dir, { recursive: true });
    if (reset) {
      for (const suffix of ['', '-wal', '-shm', '-journal']) {
        const target = `${dbPath}${suffix}`;
        if (fs.existsSync(target)) {
          fs.unlinkSync(target);
        }
      }
    }
  }

  const client = openSqliteDatabase(dbPath);
  client.exec('PRAGMA foreign_keys = ON;');
  client.exec('PRAGMA busy_timeout = 5000;');
  if (dbPath !== ':memory:') {
    client.exec('PRAGMA journal_mode = WAL;');
  }

  const schemaSql = fs.readFileSync(path.join(ROOT_DIR, 'db', 'schema.sql'), 'utf8');
  client.exec(schemaSql);

  // Idempotent in-place migration for existing SQLite files so live loans/equipment are preserved
  const staffCols = client.prepare('PRAGMA table_info(staff_users)').all().map((c) => c.name);
  if (!staffCols.includes('student_id')) {
    client.exec("ALTER TABLE staff_users ADD COLUMN student_id TEXT NOT NULL DEFAULT ''");
  }
  if (!staffCols.includes('email')) {
    client.exec("ALTER TABLE staff_users ADD COLUMN email TEXT NOT NULL DEFAULT ''");
  }
  client
    .prepare("UPDATE staff_users SET student_id = ?, email = ? WHERE username = 'student.ramy' AND student_id = ''")
    .run('241897', 'ramy.emad1@msa.edu.eg');

  const equipmentCount = client.prepare('SELECT COUNT(*) AS cnt FROM equipment').get().cnt;
  if (equipmentCount === 0) {
    const seedSql = fs.readFileSync(path.join(ROOT_DIR, 'db', 'seed.sql'), 'utf8');
    client.exec(seedSql);
  } else {
    const insertAdditional = client.prepare(
      `INSERT OR IGNORE INTO equipment (code, name, category, lab_room, specs, total_stock, available_stock)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const row of ADDITIONAL_MSA_EQUIPMENT) {
      insertAdditional.run(...row);
    }
  }

  const userCount = client.prepare('SELECT COUNT(*) AS cnt FROM staff_users').get().cnt;
  if (userCount === 0) {
    const insertUser = client.prepare(
      'INSERT INTO staff_users (username, display_name, role, student_id, email, password_hash) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const acc of SEED_ACCOUNTS) {
      const secret = process.env[acc.passwordEnv] || acc.defaultSecret;
      insertUser.run(
        acc.username,
        acc.displayName,
        acc.role,
        acc.studentId || '',
        acc.email || '',
        hashPassword(secret)
      );
    }
  }

  return client;
}

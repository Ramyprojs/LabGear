-- Reproducible fictional hardware catalog & initial loan history for LabGear Hub
-- Note: User accounts with salted scrypt password hashes are seeded via dbBootstrap.js / reset-db.js.

INSERT INTO equipment (id, code, name, category, lab_room, specs, total_stock, available_stock) VALUES
  (1, 'EMB-101', 'ESP32-S3 DevKitC Microcontroller Kit', 'Embedded Systems', 'Lab B204', 'Dual-core Xtensa LX7 240MHz, 8MB PSRAM, Wi-Fi/BLE 5.0, USB-C + breadboard jumper pack', 12, 10),
  (2, 'EMB-102', 'Xilinx Basys 3 Artix-7 FPGA Board', 'Embedded Systems', 'Lab B204', 'XC7A35T-1CPG236C FPGA, 33,280 logic cells, 7-segment display, 16 switches, VGA port', 8, 8),
  (3, 'EMB-103', 'STM32F407G-DISC1 Discovery Kit', 'Embedded Systems', 'Lab B205', 'ARM Cortex-M4 168MHz, 1MB Flash, MEMS accelerometer, integrated ST-LINK/V2-A', 10, 10),
  (4, 'ELC-201', 'Rigol DS1054Z Digital Oscilloscope', 'Electronics', 'Lab A102', '50MHz bandwidth, 4 analog channels, 1 GSa/s real-time sampling, 4 passive probes', 6, 6),
  (5, 'ELC-202', 'Saleae Logic Pro 8 USB Analyzer', 'Electronics', 'Lab A102', '8 digital/analog channels, 500 MS/s, SPI/I2C/UART/CAN protocol decoding', 5, 5),
  (6, 'ELC-203', 'Keysight E36312A Triple Output DC Power Supply', 'Electronics', 'Lab A104', '80W programmable benchtop supply, 6V/5A & +/-25V/1A isolated channels', 4, 4),
  (7, 'NET-301', 'Cisco Catalyst 2960-X 24-Port Lab Switch', 'Networking', 'Lab C301', '24x Gigabit Ethernet, 4x 1G SFP uplinks, IOS CLI console cable included', 4, 4),
  (8, 'NET-302', 'MikroTik hEX RB750Gr3 Gigabit Router', 'Networking', 'Lab C301', 'Dual-core 880MHz MIPS, 5x Gigabit ports, RouterOS v7 VLAN/OSPF/BGP lab kit', 7, 7),
  (9, 'ROB-401', 'TurtleBot3 Burger LiDAR Robotics Kit', 'Robotics', 'Lab D110', '360-degree LDS-02 LiDAR, Dynamixel XL430 actuators, Raspberry Pi 4 ROS2 Humble', 3, 3),
  (10, 'ROB-402', 'NVIDIA Jetson Orin Nano Developer Kit', 'Robotics', 'Lab D110', '1024-core Ampere GPU, 8GB LPDDR5, 40 TOPS AI compute, IMX219 CSI camera module', 2, 0),
  (11, 'EMB-104', 'STM32F103C8T6 "Blue Pill" Development Board Kit', 'Embedded Systems', 'Lab B204', 'ARM Cortex-M3 72MHz, 64KB Flash, 20KB SRAM, CAN/USART/SPI/I2C, includes ST-LINK V2 USB programmer & header pins', 25, 25),
  (12, 'EMB-105', 'STM32F411CEU6 "Black Pill" WeAct V3.1 Board Kit', 'Embedded Systems', 'Lab B204', 'ARM Cortex-M4F 100MHz with FPU, 512KB Flash, 128KB SRAM, USB-C DFU bootloader + ST-LINK V2 dongle', 20, 20),
  (13, 'EMB-106', 'Arduino Uno R3 & Mega 2560 Starter Pack', 'Embedded Systems', 'Lab B205', 'ATmega328P + ATmega2560 boards, USB-B cables, 830-tie solderless breadboard, 16x2 I2C LCD module', 30, 30),
  (14, 'EMB-107', 'Raspberry Pi 4 Model B (8GB) Complete Lab Kit', 'Embedded Systems', 'Lab B205', 'Broadcom BCM2711 quad-core Cortex-A72, 64GB microSD, official 5.1V/3A USB-C PSU, micro-HDMI & heatsink case', 10, 10),
  (15, 'EMB-108', 'TI Tiva-C TM4C123GXL LaunchPad Evaluation Kit', 'Embedded Systems', 'Lab B204', 'ARM Cortex-M4F 80MHz, dual 12-bit ADC, CAN/PWM/UART, Keil uVision & Code Composer Studio lab board', 15, 15),
  (16, 'ELC-204', 'Precision Metal-Film Resistor Assortment Box (600 pcs)', 'Electronics', 'Lab A102', '1/4W 1% tolerance E24 values: 10, 47, 100, 220, 330, 470, 1k, 2.2k, 4.7k, 10k, 47k, 100k, 1M Ohm sorted drawer', 40, 40),
  (17, 'ELC-205', 'Ceramic & Electrolytic Capacitor + Inductor Passive Kit', 'Electronics', 'Lab A102', '10pF-100nF ceramic disc/MLCC, 1uF-1000uF 25V radial electrolytic capacitors, 10uH-10mH axial inductors', 30, 30),
  (18, 'ELC-206', 'Analog Semiconductor Kit (Op-Amps, 555, BJTs & MOSFETs)', 'Electronics', 'Lab A102', 'LM741, LM358 & TL072 op-amps, NE555 timers, 2N2222/BC547/2N3906 BJTs, IRF540N/IRLZ44N MOSFETs, 1N4007 & Zener diodes', 35, 35),
  (19, 'ELC-207', '74HCxx Digital Logic Gates & Breadboard Wiring Kit', 'Electronics', 'Lab A104', '74HC00, 74HC04, 74HC08, 74HC32, 74HC86, 74HC74, 74HC595 ICs + dual 830-point breadboards & M-M/M-F/F-F jumper wires', 30, 30),
  (20, 'ELC-208', 'Potentiometers, Pushbuttons, LEDs & 7-Segment Pack', 'Electronics', 'Lab A104', '1k/10k/100k Ohm trimpots, KY-040 rotary encoder, tactile switches, 5mm RGB/Red/Green/Yellow LEDs, 7-segment displays & buzzers', 28, 28),
  (21, 'ELC-209', 'Fluke 117 True-RMS Digital Multimeter & Probe Set', 'Electronics', 'Lab A102', '600V AC/DC True-RMS multimeter, capacitance/frequency/continuity test, banana-to-alligator & IC hook leads', 14, 14),
  (22, 'NET-303', 'ESP8266 NodeMCU & LoRa SX1278 Wireless Telemetry Pair', 'Networking', 'Lab C301', '2x NodeMCU Wi-Fi boards + 2x 433MHz Ra-02 SX1278 LoRa SPI transceivers with antennas for IoT telemetry', 16, 16),
  (23, 'NET-304', 'RJ45 Crimping, Cat6 Patch & Cisco Console Toolkit', 'Networking', 'Lab C301', 'Modular RJ45/RJ11 crimper, UTP cable continuity tester, FTDI USB-to-RJ45 console cable & Cat6 plugs', 12, 12),
  (24, 'ROB-403', 'MSA Multi-Sensor, Motor Driver & Servo Mechatronics Kit', 'Robotics', 'Lab D110', 'HC-SR04 ultrasonic, MPU-6050 IMU, DHT22 sensor, IR line array, L298N H-bridge, SG90/MG996R servos & NEMA-17 stepper', 18, 18);

INSERT INTO loans (id, student_name, student_id, student_email, equipment_id, requested_quantity, course_code, expected_return_date, purpose, status, staff_note, reviewed_by) VALUES
  (1, 'Omar Khaled Mansour', '241502', 'omar.mansour@msa.edu.eg', 2, 1, 'CSE341', date('now', '+6 days'), 'VHDL finite-state machine lab experiment', 'Pending', '', ''),
  (2, 'Nourhan Tarek Hassan', '240814', 'nourhan.hassan@msa.edu.eg', 4, 1, 'ECE212', date('now', '+5 days'), 'Op-amp filter frequency response measurement', 'Pending', '', ''),
  (3, 'Mariam Adel Mostafa', '241120', 'mariam.mostafa@msa.edu.eg', 1, 2, 'CSE362c', date('now', '+8 days'), 'Wireless sensor node MQTT gateway prototype', 'Checked Out', 'Issued kits #01-#02 in Lab B204', 'tech.ahmed'),
  (4, 'Karim Hany El-Sayed', '239741', 'karim.elsayed@msa.edu.eg', 10, 2, 'CSE490', date('now', '+10 days'), 'Autonomous rover vision inference benchmark', 'Checked Out', 'Issued both Orin Nano kits for graduation project', 'tech.sara'),
  (5, 'Salma Sherif Nabil', '241305', 'salma.nabil@msa.edu.eg', 7, 1, 'CSE351', date('now', '+4 days'), 'VLAN trunking and STP convergence verification', 'Returned', 'Returned with console cable intact', 'tech.ahmed');

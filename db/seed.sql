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
  (10, 'ROB-402', 'NVIDIA Jetson Orin Nano Developer Kit', 'Robotics', 'Lab D110', '1024-core Ampere GPU, 8GB LPDDR5, 40 TOPS AI compute, IMX219 CSI camera module', 2, 0);

INSERT INTO loans (id, student_name, student_id, student_email, equipment_id, requested_quantity, course_code, expected_return_date, purpose, status, staff_note, reviewed_by) VALUES
  (1, 'Omar Khaled Mansour', '241502', 'omar.mansour@msa.edu.eg', 2, 1, 'CSE341', date('now', '+6 days'), 'VHDL finite-state machine lab experiment', 'Pending', '', ''),
  (2, 'Nourhan Tarek Hassan', '240814', 'nourhan.hassan@msa.edu.eg', 4, 1, 'ECE212', date('now', '+5 days'), 'Op-amp filter frequency response measurement', 'Pending', '', ''),
  (3, 'Mariam Adel Mostafa', '241120', 'mariam.mostafa@msa.edu.eg', 1, 2, 'CSE362c', date('now', '+8 days'), 'Wireless sensor node MQTT gateway prototype', 'Checked Out', 'Issued kits #01-#02 in Lab B204', 'tech.ahmed'),
  (4, 'Karim Hany El-Sayed', '239741', 'karim.elsayed@msa.edu.eg', 10, 2, 'CSE490', date('now', '+10 days'), 'Autonomous rover vision inference benchmark', 'Checked Out', 'Issued both Orin Nano kits for graduation project', 'tech.sara'),
  (5, 'Salma Sherif Nabil', '241305', 'salma.nabil@msa.edu.eg', 7, 1, 'CSE351', date('now', '+4 days'), 'VLAN trunking and STP convergence verification', 'Returned', 'Returned with console cable intact', 'tech.ahmed');

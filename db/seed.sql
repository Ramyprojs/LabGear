-- LabGear Hub Reproducible Seed Data
-- Course: CSE362c / CSE5531 | Fall 2026 | Lecture Group B
-- Note: Account credentials are stored strictly as salted scrypt hashes (never plaintext).

DELETE FROM sessions;
DELETE FROM loans;
DELETE FROM equipment;
DELETE FROM staff_users;
DELETE FROM sqlite_sequence WHERE name IN ('equipment', 'loans', 'staff_users');

-- 1. Authorized Staff & Standard Role Test Accounts (salted crypto.scrypt hashes)
INSERT INTO staff_users (username, full_name, email, role, password_salt, password_hash) VALUES
(
    'tech.b204',
    'Eng. Karim Mansour (Embedded Lab Technician)',
    'karim.mansour@msa.edu.eg',
    'staff',
    '901ac221b364b19bd5ac4ed006ea430c',
    '00c933ccc52963bb08da0a446e6a357012ba9c7ede61b43ab7a6bd62b6bbdb1fd85ff2932fde4173a6b588a75758bbb462fe0cd49803b15ca6a8cc2975b7e3db'
),
(
    'tech.c110',
    'Eng. Nadia Hassan (Electronics Lab Supervisor)',
    'nadia.hassan@msa.edu.eg',
    'staff',
    '039d4a05cc025b6f92754e220a0db4ce',
    '6f44d8cccd11a2a9c8f292254dd662fa40bda4b389a1afc919adbdae03bef5ac32173e972573dd72f5e14187166c462dea1fe2f9a730badd331259cf2488f49f'
),
(
    'student.demo',
    'Ramy Emad Adel (Student Account)',
    'ramy.emad1@msa.edu.eg',
    'student',
    '8c91c352b939576d29c89ef0e4a02af2',
    'ceab2f3160de091bbf03daf07dd7715854eac0aa13eaf15036c7dbd20d39c3cae92a48355785f1a5316b78160ab86157fb1d060ff22161d8709058b8c16bcdf9'
);

-- 2. Engineering Lab Hardware Catalog (10 items across 4 lab categories)
INSERT INTO equipment (code, name, category, lab_room, specs, description, condition_status, total_stock, available_stock) VALUES
(
    'EMB-001',
    'ESP32-S3 DevKitC Wi-Fi & BLE Kit',
    'Embedded Systems',
    'Lab B204',
    'Dual-core XTensa LX7 @ 240 MHz, 8 MB PSRAM, 16 MB Flash, Wi-Fi 802.11b/g/n, BLE 5.0, USB-C cable, 830-tie breadboard',
    'Complete IoT & embedded microcontroller kit for wireless sensor nodes, RTOS labs, and graduation project prototypes. Includes protective antistatic case, breadboard, and jumper wire bundle.',
    'Operational',
    10,
    8
),
(
    'EMB-002',
    'ESP32-CAM AI-Thinker Vision Module',
    'Embedded Systems',
    'Lab B204',
    'ESP32-S SoC, OV2640 2MP Camera, MicroSD slot, FTDI USB-to-TTL programmer board, 5V header',
    'Compact embedded edge-vision module with OV2640 camera sensor and USB serial programmer. Currently fully checked out for embedded computer vision coursework.',
    'Operational',
    3,
    0
),
(
    'EMB-003',
    'Digilent Basys 3 Artix-7 FPGA Trainer Board',
    'Embedded Systems',
    'Lab B204',
    'Xilinx Artix-7 XC7A35T-1CPG236C, 33,280 logic cells, 16 user switches, 4-digit 7-seg display, VGA & Pmod ports',
    'Digital logic and VHDL/Verilog synthesis trainer board used in Computer Architecture and Digital Systems Design labs.',
    'Operational',
    8,
    7
),
(
    'EMB-004',
    'STM32 Nucleo-F446RE ARM Cortex-M4 Kit',
    'Embedded Systems',
    'Lab B206',
    'STM32F446RET6 180 MHz Cortex-M4F with FPU, 512 KB Flash, integrated ST-LINK/V2-1 debugger, Arduino Uno V3 headers',
    'Industrial-grade 32-bit ARM microcontroller board with integrated hardware debugger for real-time control and CAN/SPI/I2C interfacing.',
    'Operational',
    9,
    9
),
(
    'ELC-001',
    'Rigol DS1054Z 4-Channel Digital Oscilloscope',
    'Electronics',
    'Lab C110',
    '50 MHz Bandwidth, 4 Analog Channels, 1 GSa/s real-time sample rate, 12 Mpts memory depth, 4x RP2200 passive probes',
    'Benchtop portable storage oscilloscope supplied in padded transport case with four calibrated 1x/10x probes for analog and mixed-signal debugging.',
    'Operational',
    6,
    6
),
(
    'ELC-002',
    'Fluke 117 True-RMS Digital Multimeter',
    'Electronics',
    'Lab C110',
    'True-RMS AC/DC 600V, 10A current measurement, VoltAlert non-contact voltage detection, resistance/capacitance/frequency',
    'Precision handheld digital multimeter with silicone test leads and alligator clips for circuit verification and power rail inspection.',
    'Operational',
    12,
    12
),
(
    'ELC-003',
    'Saleae Logic Pro 8 USB Logic Analyzer',
    'Electronics',
    'Lab C112',
    '8 Digital/Analog channels, 500 MS/s digital sampling, SPI/I2C/UART/CAN protocol decoders, USB 3.0 harness',
    'High-speed 8-channel USB logic and protocol analyzer with micro-hook test clips for debugging serial buses.',
    'Calibration Due',
    4,
    4
),
(
    'NET-001',
    'Cisco Catalyst 2960-CX Compact Managed Switch',
    'Networking',
    'Lab A305',
    '8x Gigabit Ethernet ports, 2x SFP uplinks, Cisco IOS LAN Base, VLAN/STP/802.1X support, RJ45 console cable included',
    'Fanless enterprise managed Layer-2/Layer-3 Lite lab switch for VLAN segmentation, trunking, and network security experiments.',
    'Operational',
    5,
    5
),
(
    'NET-002',
    'Raspberry Pi 5 (8GB) Edge Networking Kit',
    'Networking',
    'Lab A305',
    'Broadcom BCM2712 Quad-Core Cortex-A76 @ 2.4 GHz, 8 GB LPDDR4X, Dual-band Wi-Fi, Gigabit Ethernet, 64 GB NVMe/SD, 27W USB-C PSU',
    'Single-board Linux server kit pre-imaged for SDN, MQTT broker, DNS/DHCP lab topologies, and distributed systems testing.',
    'Operational',
    8,
    6
),
(
    'ROB-001',
    'TurtleBot3 Burger ROS2 Mobile Robot Platform',
    'Robotics',
    'Lab D102',
    '360° LDS-02 LiDAR, OpenCR 1.0 IMU controller, Raspberry Pi 4 companion computer, 2x Dynamixel XL430 actuators, 11.1V LiPo',
    'Modular ROS2 Humble mobile robotics platform for SLAM, autonomous navigation, and sensor fusion graduation projects.',
    'Operational',
    3,
    3
),
(
    'ROB-002',
    'NVIDIA Jetson Orin Nano 8GB Robotics Kit',
    'Robotics',
    'Lab D102',
    '1024-core NVIDIA Ampere GPU (40 TOPS), 6-core Arm Cortex-A78AE CPU, 8 GB 128-bit LPDDR5, 256 GB NVMe SSD, CSI camera ribbon',
    'Edge AI compute module for real-time robotic perception and autonomous control. All units currently issued to graduation teams.',
    'Operational',
    2,
    0
);

-- 3. Seeded Loan Records (Consistent with equipment total_stock - available_stock)
INSERT INTO loans (equipment_id, student_name, student_id, university_email, course_code, quantity, expected_return_date, purpose, status, staff_note, reviewed_by) VALUES
(
    1,
    'Ramy Emad Adel',
    '241897',
    'ramy.emad1@msa.edu.eg',
    'CSE5531',
    1,
    date('now', '+7 days'),
    'BLE telemetry gateway integration test for Lab 6 assignment',
    'Pending',
    '',
    NULL
),
(
    5,
    'Youssef Basem Badie',
    '240919',
    'youssef.bassem1@msa.edu.eg',
    'CSE362c',
    1,
    date('now', '+5 days'),
    'PWM motor driver waveform verification before lab demo',
    'Pending',
    '',
    NULL
),
(
    1,
    'Mariam Tarek Fouad',
    '241502',
    'mariam.tarek@msa.edu.eg',
    'CSE441',
    2,
    date('now', '+6 days'),
    'Dual-node ESP-NOW mesh sensor benchmark',
    'Checked Out',
    'Issued kits #01 and #02 in Lab B204 with USB-C cables verified.',
    'tech.b204'
),
(
    2,
    'Omar Khaled Nabil',
    '240811',
    'omar.khaled@msa.edu.eg',
    'CSE492',
    3,
    date('now', '+9 days'),
    'Multi-camera smart parking graduation prototype',
    'Checked Out',
    'Issued all 3 ESP32-CAM units (#01-#03) with FTDI adapters in Lab B204.',
    'tech.b204'
),
(
    3,
    'Salma Hany Mostafa',
    '242104',
    'salma.hany@msa.edu.eg',
    'CSE321',
    1,
    date('now', '+4 days'),
    'UART receiver FSM synthesis on Artix-7 FPGA',
    'Checked Out',
    'Issued Basys 3 board #05 in padded ESD pouch.',
    'tech.b204'
),
(
    9,
    'Ziad Mahmoud Samir',
    '241338',
    'ziad.mahmoud@msa.edu.eg',
    'CSE465',
    2,
    date('now', '+8 days'),
    'Containerized MQTT cluster edge routing experiment',
    'Checked Out',
    'Issued RPi5 kits #03 and #04 with 27W USB-C power adapters in Lab A305.',
    'tech.c110'
),
(
    11,
    'Hana Sherif Adel',
    '239945',
    'hana.sherif@msa.edu.eg',
    'CSE499',
    2,
    date('now', '+12 days'),
    'Autonomous rover visual odometry benchmark',
    'Checked Out',
    'Issued both Jetson Orin Nano units (#01-#02) for Senior Capstones.',
    'tech.c110'
),
(
    3,
    'Nouran Adel Ibrahim',
    '241088',
    'nouran.adel@msa.edu.eg',
    'CSE321',
    1,
    date('now', '-3 days'),
    '7-segment multiplexed counter verification',
    'Returned',
    'Returned complete and tested in Lab B204; stock incremented.',
    'tech.b204'
),
(
    7,
    'Karim Waleed Sami',
    '242619',
    'karim.waleed@msa.edu.eg',
    'CSE351',
    1,
    date('now', '+3 days'),
    'SPI flash timing capture',
    'Rejected',
    'Unit #02 scheduled for bench calibration; please reserve alternative window.',
    'tech.c110'
);

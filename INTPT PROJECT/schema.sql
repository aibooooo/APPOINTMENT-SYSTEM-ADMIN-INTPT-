CREATE DATABASE IF NOT EXISTS umak_library
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE umak_library;

-- =========================
-- DEPARTMENTS
-- =========================
CREATE TABLE IF NOT EXISTS departments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(10) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL UNIQUE
) ENGINE=InnoDB;

INSERT INTO departments (code, name) VALUES
('CCIS', 'College of Computing and Information Sciences'),
('CBFS', 'College of Business and Financial Science'),
('CET',  'College of Engineering and Technology'),
('CAS',  'College of Arts and Sciences'),
('ION',  'Institute of Nursing');

-- =========================
-- COURSES
-- =========================
CREATE TABLE IF NOT EXISTS courses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    department_id INT NOT NULL,
    name VARCHAR(200) NOT NULL,
    FOREIGN KEY (department_id) REFERENCES departments(id)
) ENGINE=InnoDB;

INSERT INTO courses (department_id, name)
SELECT id, 'BS in Information Technology' FROM departments WHERE code = 'CCIS'
UNION ALL
SELECT id, 'BS in Computer Science' FROM departments WHERE code = 'CCIS'
UNION ALL
SELECT id, 'Associate in Computer Technology' FROM departments WHERE code = 'CCIS'
UNION ALL
SELECT id, 'BS in Business Administration Major in Human Resource Development Management' FROM departments WHERE code = 'CBFS'
UNION ALL
SELECT id, 'BS in Business Administration Major in Supply Management' FROM departments WHERE code = 'CBFS'
UNION ALL
SELECT id, 'BS in Business Administration Major in Building and Property Management' FROM departments WHERE code = 'CBFS'
UNION ALL
SELECT id, 'BS in Civil Engineering' FROM departments WHERE code = 'CET'
UNION ALL
SELECT id, 'BS in Electrical Engineering' FROM departments WHERE code = 'CET'
UNION ALL
SELECT id, 'BS in Mechanical Engineering' FROM departments WHERE code = 'CET'
UNION ALL
SELECT id, 'BS in Psychology' FROM departments WHERE code = 'CAS'
UNION ALL
SELECT id, 'BS in Political Science' FROM departments WHERE code = 'CAS'
UNION ALL
SELECT id, 'BS in Nursing' FROM departments WHERE code = 'ION'
UNION ALL
SELECT id, 'Diploma in Nursing' FROM departments WHERE code = 'ION';

-- =========================
-- BOOKS
-- =========================
CREATE TABLE IF NOT EXISTS books (
    book_id INT AUTO_INCREMENT PRIMARY KEY,
    isbn VARCHAR(20),
    author VARCHAR(100),
    title VARCHAR(100),
    publisher VARCHAR(50),
    edition VARCHAR(20),
    genre VARCHAR(30),
    pages INT
) ENGINE=InnoDB;

INSERT INTO books (book_id, isbn, author, title, publisher, edition, genre, pages) VALUES
(1001, '978-1-503922-10-7', 'Arden Wolfe', 'UMAK', 'Silver Root Press', '1st Edition', 'Fantasy Mystery', 381),
(1003, '978-1-892344-19-5', 'Cedric Hale', 'Machines of the Sun', 'HyperNova Books', '2nd Edition', 'Science Fiction', 529),
(1004, '978-0-612771-03-8', 'Maevelyn Park', 'The Color of Falling Leaves', 'Golden Hour Press', '1st Edition', 'Drama', 315),
(1005, '978-1-993022-67-2', 'Rowan Lark', 'Shadow of the Ticking Tower', 'Clockspire Publishing', '1st Edition', 'Steampunk Adventure', 404),
(1006, '978-1-710422-88-9', 'Theo Kingsley', 'Beyond the Helix', 'Quantum Wind Publishers', '3rd Edition', 'Techno-Thriller', 498),
(1007, '978-0-944833-56-5', 'Emilia Frost', 'The Silent Snowbird', 'WhiteFeather Press', '1st Edition', 'Romance / Drama', 302),
(1008, '978-1-420311-10-9', 'Mira Santos', 'Bulong ng Alon', 'Panahon Publishing', '1st Edition', 'Filipino Literature', 276),
(1009, '978-0-771330-98-1', 'Damien Cross', 'The Last Algorithm', 'Binary Forge Publishing', '2nd Edition', 'Cyberpunk Thriller', 437),
(1010, '978-1-662341-77-6', 'Harper Vail', 'Stars That Never Sleep', 'NightSky House Press', '1st Edition', 'Poetry / Literature', 161),
(1011, '978-1-888294-23-4', 'Gale Everhart', 'The Keymaker of Hollow Street', 'Lantern Gate Books', '1st Edition', 'Fantasy', 412),
(1012, '978-0-552914-62-7', 'Savannah Reed', 'Three Wishes at Dusk', 'Amberlight Publishing', '1st Edition', 'Magical Realism', 289),
(1013, '978-1-905612-99-1', 'Callum Black', 'Iron Serpents', 'Steelborn Books', '1st Edition', 'Military Sci-Fi', 533),
(1014, '978-0-844550-19-4', 'Yumi Takahashi', 'Moonlit Ink', 'Lotus Petal Press', '1st Edition', 'Poetry / Culture', 203),
(1015, '978-1-667291-88-2', 'Rocco Villaverde', 'The Golden Tobacco Road', 'Archipelago Press', '1st Edition', 'Historical Fiction (PH)', 388),
(1016, '978-0-712281-52-9', 'Henri Locke', 'The Pendulum and the Veil', 'ShadowQuill Publishing', '2nd Edition', 'Mystery / Thriller', 354),
(1017, '978-1-483722-11-3', 'Kiera Lorne', 'Beneath the Sapphire Sky', 'Azure Horizon House', '1st Edition', 'Romantic Drama', 297),
(1018, '978-0-944221-61-1', 'Tobias Grayson', 'Ashes of the First King', 'Iron Crest Press', '1st Edition', 'Epic Fantasy', 694),
(1019, '978-1-903501-17-8', 'Celeste Wynn', 'Salt Lines', 'Harborlight Books', '1st Edition', 'Fiction / Family Drama', 331),
(1020, '978-0-533291-04-6', 'Rene Carandang', 'Under the Banyan of Memories', 'Lakbay Pahina Publishing', '1st Edition', 'Filipino Novel', 260),
(1021, '978-1-670922-33-5', 'Xander Vale', 'Digital Ghosts', 'Neon Byte Publishing', '1st Edition', 'Sci-Fi Horror', 418),
(1022, '978-0-884231-13-6', 'Ayla Thorn', 'Embroidery of Silence', 'RavenSong Books', '1st Edition', 'Psychological Fiction', 352),
(1023, '978-1-764330-91-2', 'Orion Sage', 'Stars of the Forgotten Temple', 'Celestial Archive Press', '1st Edition', 'Fantasy / Adventure', 573),
(1024, '978-0-722199-55-9', 'Lucia Rivera', 'Harana Para sa Bituin', 'Tinta at Papel PH', '1st Edition', 'Romance / Filipino Literature', 248),
(1025, '978-1-804991-70-4', 'Dr. Felix Armand', 'The Philosophy of Future Ethics', 'ModernMind Academic Press', '2nd Edition', 'Non-Fiction / Philosophy', 466),
(1026, '978-0-966291-80-3', 'Corvin Stroud', 'Blackwater Harbor', 'Dark Anchor Publishing', '1st Edition', 'Crime Thriller', 409);

-- =========================
-- STUDENTS
-- =========================
CREATE TABLE IF NOT EXISTS students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(20) NOT NULL UNIQUE,
    last_name VARCHAR(80) NOT NULL,
    first_name VARCHAR(80) NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO students (id, student_id, last_name, first_name, password, created_at) VALUES
(1,'A12449177','ESCALO','RHENESHIA CRYSTEL','escalo1234','2026-05-10 11:21:01'),
(2,'K12254668','SORIANO','JAMES BON','james1234','2026-05-10 16:28:09');

-- =========================
-- CUBICLES
-- =========================
CREATE TABLE IF NOT EXISTS cubicles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cubicle_number VARCHAR(10) NOT NULL UNIQUE,
    is_active TINYINT(1) DEFAULT 1
) ENGINE=InnoDB;

INSERT INTO cubicles (cubicle_number) VALUES
('C1'),('C2'),('C3'),('C4'),
('C5'),('C6'),('C7'),('C8'),
('C9'),('C10'),('C11'),('C12');

-- =========================
-- TIME SLOTS
-- =========================
CREATE TABLE IF NOT EXISTS time_slots (
    id INT AUTO_INCREMENT PRIMARY KEY,
    slot_order TINYINT NOT NULL,
    slot_label VARCHAR(30) NOT NULL UNIQUE
) ENGINE=InnoDB;

INSERT INTO time_slots (slot_order, slot_label) VALUES
(1,'8AM-9AM'),
(2,'9AM-10AM'),
(3,'10AM-11AM'),
(4,'11AM-12PM'),
(5,'12PM-1PM'),
(6,'1PM-2PM'),
(7,'2PM-3PM'),
(8,'3PM-4PM'),
(9,'4PM-5PM');

-- =========================
-- BOOKINGS
-- =========================
CREATE TABLE IF NOT EXISTS bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(20) NOT NULL,
    last_name VARCHAR(80) NOT NULL,
    first_name VARCHAR(80) NOT NULL,
    department_id INT NOT NULL,
    course_id INT NOT NULL,
    section VARCHAR(20) NOT NULL,
    amount TINYINT NOT NULL DEFAULT 1,
    reason TEXT NOT NULL,
    cubicle_id INT NOT NULL,
    time_slot_id INT NOT NULL,
    booking_date DATE NOT NULL,
    status ENUM('pending','approved','cancelled','completed') DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (department_id) REFERENCES departments(id),
    FOREIGN KEY (course_id) REFERENCES courses(id),
    FOREIGN KEY (cubicle_id) REFERENCES cubicles(id),
    FOREIGN KEY (time_slot_id) REFERENCES time_slots(id),
    UNIQUE KEY unique_booking (cubicle_id, time_slot_id, booking_date)
) ENGINE=InnoDB;
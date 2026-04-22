CREATE DATABASE IF NOT EXISTS umak_library
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE umak_library;

CREATE TABLE IF NOT EXISTS departments (
    id     INT AUTO_INCREMENT PRIMARY KEY,
    code   VARCHAR(10)  NOT NULL UNIQUE,
    name   VARCHAR(150) NOT NULL UNIQUE
);

INSERT INTO departments (code, name) VALUES
    ('CCIS', 'College of Computing and Information Sciences'),
    ('CBFS', 'College of Business and Financial Science'),
    ('CET',  'College of Engineering and Technology'),
    ('CAS',  'College of Arts and Sciences'),
    ('ION',  'Institute of Nursing');

CREATE TABLE IF NOT EXISTS courses (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    department_id INT NOT NULL,
    name          VARCHAR(200) NOT NULL,
    FOREIGN KEY (department_id) REFERENCES departments(id)
);

INSERT INTO courses (department_id, name)
SELECT id, 'BS in Information Technology'    FROM departments WHERE code = 'CCIS' UNION ALL
SELECT id, 'BS in Computer Science'          FROM departments WHERE code = 'CCIS' UNION ALL
SELECT id, 'Associate in Computer Technology' FROM departments WHERE code = 'CCIS';

INSERT INTO courses (department_id, name)
SELECT id, 'BS in Business Administration Major in Human Resource Development Management' FROM departments WHERE code = 'CBFS' UNION ALL
SELECT id, 'BS in Business Administration Major in Supply Management'                     FROM departments WHERE code = 'CBFS' UNION ALL
SELECT id, 'BS in Business Administration Major in Building and Property Management'      FROM departments WHERE code = 'CBFS';

INSERT INTO courses (department_id, name)
SELECT id, 'BS in Civil Engineering'       FROM departments WHERE code = 'CET' UNION ALL
SELECT id, 'BS in Electrical Engineering'  FROM departments WHERE code = 'CET' UNION ALL
SELECT id, 'BS in Mechanical Engineering'  FROM departments WHERE code = 'CET';

INSERT INTO courses (department_id, name)
SELECT id, 'BS in Psychology'  FROM departments WHERE code = 'CAS' UNION ALL
SELECT id, 'BS in Political Science' FROM departments WHERE code = 'CAS';

INSERT INTO courses (department_id, name)
SELECT id, 'BS in Nursing' FROM departments WHERE code = 'ION' UNION ALL
SELECT id, 'Diploma in Nursing' FROM departments WHERE code = 'ION';

CREATE TABLE IF NOT EXISTS students (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    student_id   VARCHAR(20)  NOT NULL UNIQUE,
    last_name    VARCHAR(80)  NOT NULL,
    first_name   VARCHAR(80)  NOT NULL,
    password     VARCHAR(255) NOT NULL,
    created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cubicles (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    cubicle_number VARCHAR(10) NOT NULL UNIQUE,
    is_active      TINYINT(1) DEFAULT 1
);

INSERT INTO cubicles (cubicle_number) VALUES
    ('C1'),('C2'),('C3'),('C4'),
    ('C5'),('C6'),('C7'),('C8'),
    ('C9'),('C10'),('C11'),('C12');

CREATE TABLE IF NOT EXISTS time_slots (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    slot_order TINYINT NOT NULL,
    slot_label VARCHAR(30) NOT NULL UNIQUE
);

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

CREATE TABLE IF NOT EXISTS bookings (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    student_id     VARCHAR(20)  NOT NULL,
    last_name      VARCHAR(80)  NOT NULL,
    first_name     VARCHAR(80)  NOT NULL,
    department_id  INT          NOT NULL,
    course_id      INT          NOT NULL,
    section        VARCHAR(20)  NOT NULL,
    amount         TINYINT      NOT NULL DEFAULT 1,
    reason         TEXT         NOT NULL,
    cubicle_id     INT          NOT NULL,
    time_slot_id   INT          NOT NULL,
    booking_date   DATE         NOT NULL,
    status         ENUM('pending','approved','cancelled','completed') DEFAULT 'pending',
    created_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (department_id) REFERENCES departments(id),
    FOREIGN KEY (course_id)     REFERENCES courses(id),
    FOREIGN KEY (cubicle_id)    REFERENCES cubicles(id),
    FOREIGN KEY (time_slot_id)  REFERENCES time_slots(id),
    UNIQUE KEY unique_booking (cubicle_id, time_slot_id, booking_date)
);

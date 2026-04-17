const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.resolve(__dirname, 'aastmt_v2.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the new SQLite database v2.');
        
        db.run('PRAGMA foreign_keys = ON;', (err) => {
            if(err) console.error("Pragma error:", err);
            createTables();
        });
    }
});

function createTables() {
    db.serialize(() => {
        // Users Table
        db.run(`CREATE TABLE IF NOT EXISTS Users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            employee_id TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('Branch_Manager', 'Manager', 'Admin', 'Secretary')),
            delegated_to_id INTEGER,
            delegated_until DATETIME,
            can_view_available_rooms_exception BOOLEAN DEFAULT 0,
            FOREIGN KEY (delegated_to_id) REFERENCES Users(id)
        )`);

        // Rooms Table
        db.run(`CREATE TABLE IF NOT EXISTS Rooms (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            type TEXT NOT NULL CHECK(type IN ('Lecture', 'Multi_Purpose', 'Section')),
            capacity INTEGER NOT NULL
        )`);

        // Reservations Table
        db.run(`CREATE TABLE IF NOT EXISTS Reservations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            room_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            date DATE NOT NULL,
            start_time TIME NOT NULL,
            end_time TIME NOT NULL,
            type TEXT NOT NULL CHECK(type IN ('Fixed', 'Exceptional', 'Event')),
            status TEXT NOT NULL CHECK(status IN ('Pending_Manager', 'Pending_Branch_Manager', 'Approved', 'Rejected')),
            purpose TEXT,
            event_manager_name TEXT,
            technical_requirements TEXT,
            reject_reason TEXT,
            suggested_alternative TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (room_id) REFERENCES Rooms(id),
            FOREIGN KEY (user_id) REFERENCES Users(id)
        )`, () => {
             seedData();
        });
    });
}

function seedData() {
    db.get("SELECT COUNT(*) AS count FROM Rooms", (err, row) => {
        if (!err && row.count === 0) {
            const insertRoom = db.prepare("INSERT INTO Rooms (name, type, capacity) VALUES (?, ?, ?)");
            insertRoom.run("القاعة 101", "Lecture", 50);
            insertRoom.run("المدرج الرئيسي", "Lecture", 100);
            insertRoom.run("القاعة المتعددة A", "Multi_Purpose", 300);
            insertRoom.run("سيكشن 1", "Section", 30);
            insertRoom.finalize();
            console.log("Seeded basic rooms");
        }
    });

    db.get("SELECT COUNT(*) AS count FROM Users", (err, row) => {
        if (!err && row.count === 0) {
            const salt = bcrypt.genSaltSync(10);
            const defaultPasswordHash = bcrypt.hashSync("123456", salt);

            const insertUser = db.prepare(`INSERT INTO Users 
                (employee_id, name, password_hash, role) 
                VALUES (?, ?, ?, ?)`);
                
            insertUser.run("1000", "مدير الفرع", defaultPasswordHash, "Branch_Manager");
            insertUser.run("2000", "المسؤول الأول (Manager)", defaultPasswordHash, "Manager");
            insertUser.run("3000", "الأدمن", defaultPasswordHash, "Admin");
            insertUser.run("4000", "سكرتارية", defaultPasswordHash, "Secretary");
            insertUser.finalize();
            console.log("Seeded default users with password: '123456'");
        }
    });
}

module.exports = db;

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./database');

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'supersecret_aastmt_key';

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token == null) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

app.post('/api/login', (req, res) => {
    const { employee_id, password } = req.body;
    db.get(`SELECT * FROM Users WHERE employee_id = ?`, [employee_id], (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(401).json({ error: 'المستخدم غير موجود' });

        const passwordIsValid = bcrypt.compareSync(password, user.password_hash);
        if (!passwordIsValid) return res.status(401).json({ error: 'كلمة المرور خاطئة' });

        const token = jwt.sign(
            { id: user.id, role: user.role, name: user.name, can_view: user.can_view_available_rooms_exception },
            JWT_SECRET,
            { expiresIn: 86400 }
        );

        res.status(200).json({
            auth: true, token,
            user: { id: user.id, name: user.name, role: user.role }
        });
    });
});

app.get('/api/rooms', authenticateToken, (req, res) => {
    db.all(`SELECT * FROM Rooms`, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/reservations', authenticateToken, (req, res) => {
    const userRole = req.user.role;
    let query = `
        SELECT r.*, rm.name as room_name, rm.type as room_type, u.name as booked_by
        FROM Reservations r
        JOIN Rooms rm ON r.room_id = rm.id
        JOIN Users u ON r.user_id = u.id
    `;
    
    if (userRole === 'Admin' || userRole === 'Secretary') {
        query += ` WHERE r.user_id = ${req.user.id}`;
    }

    db.all(query, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/reservations', authenticateToken, (req, res) => {
    const { room_id, date, start_time, end_time, type, purpose, event_manager_name, technical_requirements } = req.body;
    const userRole = req.user.role;
    const userId = req.user.id;

    const reservationDateTime = new Date(`${date}T${start_time}`);
    const now = new Date();
    const hoursDifference = (reservationDateTime - now) / (1000 * 60 * 60);

    if (userRole === 'Admin' && hoursDifference < 24) {
        return res.status(400).json({ error: 'يُمنع الأدمن من الحجز لحل أقل من 24 ساعة.' });
    }
    if (userRole === 'Secretary' && hoursDifference < 48) {
        return res.status(400).json({ error: 'السكرتيريا يجب أن تحجز قبل 48 ساعة على الأقل.' });
    }

    db.get('SELECT type FROM Rooms WHERE id = ?', [room_id], (err, room) => {
        if (err || !room) return res.status(400).json({ error: 'قاعة غير موجودة' });
        
        if (userRole === 'Secretary' && room.type !== 'Multi_Purpose') {
            return res.status(400).json({ error: 'تقتصر صلاحيات السكرتيريا على القاعات متعددة الأغراض فقط.' });
        }

        let targetStatus = 'Pending_Manager'; 
        if (userRole === 'Manager') {
            targetStatus = 'Pending_Branch_Manager'; 
        } else if (userRole === 'Branch_Manager') {
            targetStatus = 'Approved'; 
        }

        const conflictQuery = `
            SELECT * FROM Reservations 
            WHERE room_id = ? AND date = ? AND status IN ('Approved', 'Pending_Manager', 'Pending_Branch_Manager')
            AND ((start_time < ? AND end_time > ?))
        `;
        
        db.get(conflictQuery, [room_id, date, end_time, start_time], (err, conflict) => {
            if (err) return res.status(500).json({ error: err.message });
            
            if (conflict) {
                return res.status(409).json({ error: 'عذراً، هذه القاعة غير متاحة في هذا التوقيت.' });
            }

            const insertQuery = `
                INSERT INTO Reservations (room_id, user_id, date, start_time, end_time, type, status, purpose, event_manager_name, technical_requirements)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `;
            db.run(insertQuery, [room_id, userId, date, start_time, end_time, type, targetStatus, purpose, event_manager_name, technical_requirements], function(err) {
                if (err) return res.status(500).json({ error: err.message });
                res.status(201).json({ id: this.lastID, status: targetStatus, message: 'تم الإرسال بنجاح' });
            });
        });
    });
});

app.post('/api/reservations/find-alternative', authenticateToken, (req, res) => {
    const { room_id, date, start_time, end_time } = req.body;
    db.get('SELECT type FROM Rooms WHERE id = ?', [room_id], (err, requestedRoom) => {
        if (err || !requestedRoom) return res.status(400).json({ error: 'لا توجد قاعة' });
        
        const altQuery = `
            SELECT r.* FROM Rooms r
            WHERE r.type = ? AND r.id != ?
            AND r.id NOT IN (
                SELECT res.room_id FROM Reservations res
                WHERE res.date = ? 
                AND res.status IN ('Approved', 'Pending_Manager')
                AND ((res.start_time < ? AND res.end_time > ?))
            )
            LIMIT 1
        `;
        db.get(altQuery, [requestedRoom.type, room_id, date, end_time, start_time], (err, altRoom) => {
            if (altRoom) {
                return res.json({ suggestion: `القاعة محجوزة، ولكن [${altRoom.name}] فارغة ويمكن استخدامها في نفس الوقت كبديل.` });
            } else {
                return res.json({ suggestion: 'القاعة محجوزة. لا يوجد بديل متاح في نفس الوقت.' });
            }
        });
    });
});

app.patch('/api/reservations/:id/status', authenticateToken, (req, res) => {
    const { status, reject_reason, suggested_alternative } = req.body;
    const userRole = req.user.role;
    
    if (userRole !== 'Manager' && userRole !== 'Branch_Manager') {
        return res.status(403).json({ error: 'صلاحيات غير كافية لإتخاذ القرار' });
    }

    db.run(
        'UPDATE Reservations SET status = ?, reject_reason = ?, suggested_alternative = ? WHERE id = ?',
        [status, reject_reason, suggested_alternative, req.params.id],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(200).json({ message: 'تم التحديث بنجاح' });
        }
    );
});

app.listen(3001, () => {
    console.log('Backend server v2 running on port 3001');
});

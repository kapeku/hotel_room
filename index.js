const express = require('express');
const session = require('express-session');
const passport = require('passport');
const app = express();
const { Sequelize, DataTypes } = require('sequelize');

const db = new Sequelize('hotel_room', 'postgres', '123', {
    host: 'localhost',
    port: 5432,
    dialect: 'postgres',
});

const Room = db.define('Room', {
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    status: {
        type: DataTypes.ENUM('free', 'booked', 'occupied', 'cleaning'),
        defaultValue: 'free',
        allowNull: false,
    },
    user: {
        type: DataTypes.STRING,
        allowNull: false,
    }
});

const User = db.define('User', {
    username: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false
    },
    password: {
        type: DataTypes.STRING,
        allowNull: false
    }
});

User.hasMany(Room, { foreignKey: 'user', sourceKey: 'username' });
Room.belongsTo(User, { foreignKey: 'user', targetKey: 'username' });

db.sync({ alter: true });

db.authenticate()
    .then(() => console.log('Database connected...'))
    .catch(err => console.log('Error: ' + err) )


app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.set('trust proxy', 1);


app.use(session({
    secret: 'keyboard cat',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: false, 
        maxAge: 24 * 60 * 60 * 1000,
        httpOnly: true,
        sameSite: 'lax'
    }
}));


app.use(passport.initialize());
app.use(passport.session());

var LocalStrategy = require('passport-local');

passport.use(new LocalStrategy(async function verify(username, password, cb) {
    try {
        const user = await User.findOne({ where: { username } });

        if (!user || user.password !== password) {
            return cb(null, false, { message: 'Неверное имя пользователя или пароль' });
        }

        return cb(null, user); 
    } catch (err) {
        return cb(err);
    }
}));

passport.serializeUser(function(user, cb) {
    process.nextTick(function() {
        cb(null, { id: user.username, username: user.username });
    });
});

passport.deserializeUser(function(user, cb) {
    process.nextTick(function() {
        return cb(null, user);
    });
});

function auth(req, res, next) {
    if (req.isAuthenticated()) {
        return next();
    }
    if (req.path.startsWith('/api/')) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    res.redirect('/login');
}

app.get('/registry', function(req, res) {
    res.render('registry', { error: null });
});

app.post('/registry', async function(req, res) {
    const { username, password } = req.body;

    try {
        
        const existingUser = await User.findOne({ where: { username } });

        if (existingUser) {
            return res.render('registry', { error: 'Пользователь уже существует' });
        }

        await User.create({ username, password }); 
        res.redirect('/login');
    } catch (err) {
        res.render('registry', { error: 'Ошибка регистрации: ' + err.message });
    }
});


app.get('/login', function(req, res) {
    res.render('login');
});

app.post('/login', passport.authenticate('local', {
    successRedirect: '/',
    failureRedirect: '/login?error=1',
    failureFlash: false
}));

app.get('/logout', function(req, res, next) {
    req.logout(function(err) {
        if (err) {
            return next(err);
        }
        res.redirect('/login');
    });
});


app.get('/api/rooms', auth, async function(req, res) {
    try {
        const user = req.user.username;
        const free = await Room.findAll({ where: { user: user, status: 'free' } });
        const booked = await Room.findAll({ where: { user: user, status: 'booked' } });
        const occupied = await Room.findAll({ where: { user: user, status: 'occupied' } });
        const cleaning = await Room.findAll({ where: { user: user, status: 'cleaning' } });
        res.json({ free, booked, occupied, cleaning });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/current-user', auth, async function(req, res) {
    res.json({ username: req.user.username });
});

app.post('/api/rooms', auth, async function(req, res) {
    try {
        const name = req.body.name;
        const user = req.user.username;
        if (name) {
            const room = await Room.create({ name, user, status: 'free' });
            res.json({ room });
        } else {
            res.status(400).json({ error: 'Name is required' });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/rooms/add', auth, async function(req, res) {
    try {
        const name = req.body.name;
        const user = req.user.username;
        
        if (!name || !name.trim()) {
            const free = await Room.findAll({ where: { user: user, status: 'free' } });
            const booked = await Room.findAll({ where: { user: user, status: 'booked' } });
            const occupied = await Room.findAll({ where: { user: user, status: 'occupied' } });
            const cleaning = await Room.findAll({ where: { user: user, status: 'cleaning' } });
            
            return res.render('index', {
                currentUser: user,
                free: free,
                booked: booked,
                occupied: occupied,
                cleaning: cleaning,
                error: 'Имя номера обязательно',
                success: null
            });
        }
        
        await Room.create({ name: name.trim(), user, status: 'free' });
        res.redirect('/');
    } catch (error) {
        const user = req.user.username;
        const free = await Room.findAll({ where: { user: user, status: 'free' } });
        const booked = await Room.findAll({ where: { user: user, status: 'booked' } });
        const occupied = await Room.findAll({ where: { user: user, status: 'occupied' } });
        const cleaning = await Room.findAll({ where: { user: user, status: 'cleaning' } });
        
        res.render('index', {
            currentUser: user,
            free: free,
            booked: booked,
            occupied: occupied,
            cleaning: cleaning,
            error: 'Ошибка при добавлении номера: ' + error.message,
            success: null
        });
    }
});

app.post('/rooms/:id/move', auth, async function(req, res) {
    try {
        const user = req.user.username;
        const roomId = req.params.id;
        const newStatus = req.body.status;
        
        if (!['free', 'booked', 'occupied', 'cleaning'].includes(newStatus)) {
            const free = await Room.findAll({ where: { user: user, status: 'free' } });
            const booked = await Room.findAll({ where: { user: user, status: 'booked' } });
            const occupied = await Room.findAll({ where: { user: user, status: 'occupied' } });
            const cleaning = await Room.findAll({ where: { user: user, status: 'cleaning' } });
            
            return res.render('index', {
                currentUser: user,
                free: free,
                booked: booked,
                occupied: occupied,
                cleaning: cleaning,
                error: 'Неверный статус',
                success: null
            });
        }
        
        const room = await Room.findOne({ where: { id: roomId, user: user } });
        if (room) {
            room.status = newStatus;
            await room.save();
            res.redirect('/');
        } else {
            const free = await Room.findAll({ where: { user: user, status: 'free' } });
            const booked = await Room.findAll({ where: { user: user, status: 'booked' } });
            const occupied = await Room.findAll({ where: { user: user, status: 'occupied' } });
            const cleaning = await Room.findAll({ where: { user: user, status: 'cleaning' } });
            
            res.render('index', {
                currentUser: user,
                free: free,
                booked: booked,
                occupied: occupied,
                cleaning: cleaning,
                error: 'Номер не найден',
                success: null
            });
        }
    } catch (error) {
        const user = req.user.username;
        const free = await Room.findAll({ where: { user: user, status: 'free' } });
        const booked = await Room.findAll({ where: { user: user, status: 'booked' } });
        const occupied = await Room.findAll({ where: { user: user, status: 'occupied' } });
        const cleaning = await Room.findAll({ where: { user: user, status: 'cleaning' } });
        
        res.render('index', {
            currentUser: user,
            free: free,
            booked: booked,
            occupied: occupied,
            cleaning: cleaning,
            error: 'Ошибка при перемещении номера: ' + error.message,
            success: null
        });
    }
});

app.post('/rooms/clear', auth, async function(req, res) {
    try {
        const user = req.user.username;
        await Room.destroy({ where: { user: user } });
        res.redirect('/');
    } catch (error) {
        const user = req.user.username;
        const free = await Room.findAll({ where: { user: user, status: 'free' } });
        const booked = await Room.findAll({ where: { user: user, status: 'booked' } });
        const occupied = await Room.findAll({ where: { user: user, status: 'occupied' } });
        const cleaning = await Room.findAll({ where: { user: user, status: 'cleaning' } });
        
        res.render('index', {
            currentUser: user,
            free: free,
            booked: booked,
            occupied: occupied,
            cleaning: cleaning,
            error: 'Ошибка при очистке списков: ' + error.message,
            success: null
        });
    }
});

app.put('/api/rooms/:id/move', auth, async function(req, res) {
    try {
        const user = req.user.username;
        const roomId = req.params.id;
        const newStatus = req.body.status;
        
        if (!['free', 'booked', 'occupied', 'cleaning'].includes(newStatus)) {
            return res.status(400).json({ error: 'Invalid status' });
        }
        
        const room = await Room.findOne({ where: { id: roomId, user: user } });
        if (room) {
            room.status = newStatus;
            await room.save();
            res.json({ room });
        } else {
            res.status(404).json({ error: 'Room not found' });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/rooms', auth, async function(req, res) {
    try {
        const user = req.user.username;
        await Room.destroy({ where: { user: user } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


app.get('/', auth, async function(req, res) {
    try {
        const user = req.user.username;
        const free = await Room.findAll({ where: { user: user, status: 'free' } });
        const booked = await Room.findAll({ where: { user: user, status: 'booked' } });
        const occupied = await Room.findAll({ where: { user: user, status: 'occupied' } });
        const cleaning = await Room.findAll({ where: { user: user, status: 'cleaning' } });
        
        res.render('index', {
            currentUser: user,
            free: free,
            booked: booked,
            occupied: occupied,
            cleaning: cleaning,
            error: null,
            success: null
        });
    } catch (error) {
        res.render('index', {
            currentUser: req.user.username,
            free: [],
            booked: [],
            occupied: [],
            cleaning: [],
            error: 'Ошибка загрузки данных: ' + error.message,
            success: null
        });
    }
});


app.listen(3000, () => {
    console.log("server started");
});
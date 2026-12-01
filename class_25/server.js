// to find "NEW" for sessions, search "NEW:" in the file
const express = require('express');
const multer = require('multer');
const nedb = require('@seald-io/nedb');
const nunjucks = require('nunjucks');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcrypt')
const expressSession = require('express-session')
const nedbSession = require('nedb-promises-session-store');

const app = express();
const upload = multer({
	dest: 'public/uploads',
});
const database = new nedb({
	filename: 'database.db',
	autoload: true,
});
const userdb = new nedb({
	filename: 'userdb.db',
	autoload: true
})
nunjucks.configure('views', {
	autoescape: true,
	express: app,
	noCache: true,
});
// NEW: adding sessions
const nedbSessionInit = nedbSession({
	connect: expressSession,
	filename: 'sessions.txt',
});

app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.set('view engine', 'njk');
app.use(cookieParser());
// NEW: middleware for session
app.use(
	expressSession({
		store: nedbSessionInit,
		cookie: {
			maxAge: 1000 * 60 * 60 * 24 * 365, // arbitrary amount of time in future
		},
		secret: 'supersecret12345',
	}),
);


app.get('/', (req, res) => {
	let totalVisits = 1;

	if (req.cookies.visits) {
		let convertToNumber = parseInt(req.cookies.visits);
		totalVisits = convertToNumber + 1;
	}

	res.cookie('visits', totalVisits, {
		expires: new Date(Date.now() + 100 * 365 * 24 * 60 * 60 * 1000),
	});

	// NEW: add session to parameters
	// this will be needed every time you need a session on a page
	res.render('home.njk', { serverData: totalVisits, loggedIn: req.session.loggedInUser, id: req.session._id });
});

app.get('/signup', (req, res)=>{
	res.render('signup.njk', { loggedIn: req.session.loggedInUser });
})

// NEW: added route parameter of :id
app.get('/profile/:id', (req, res) => {
	console.log(req.params.id);

	// NEW: add session to parameters
	// this will be needed every time you need a session on a page
	res.render('profile.njk', {
		loggedIn: req.session.loggedInUser,
		id: req.session._id,
	});
});

app.post('/register', (req, res)=>{

	let encryptedPassword = bcrypt.hashSync(req.body.pass, 10)

	let userToBeAdded = {
		username: req.body.username,
		password: encryptedPassword
	}

	userdb.insert(userToBeAdded, (err, insertedUser)=>{
		res.redirect('/login')
	})
})

app.get('/login', (req, res)=>{
	res.render('login.njk')
})

// NEW: add logout by deleting the user from the session
app.get('/logout', (req, res) => {
	delete req.session.loggedInUser;
	delete req.session._id;
	res.redirect('/login');
});

app.post('/authenticate', (req, res)=>{
	let searchedUser = {
		username: req.body.username
	}

	userdb.findOne(searchedUser, (err, foundUser)=>{
		if(foundUser == null || err){
			res.redirect('/login?username=not-found')
		} else{
			let checkPassword = bcrypt.compareSync(req.body.pass, foundUser.password)
			if(checkPassword){
				// NEW: added sessions
				let session = req.session;
				session.loggedInUser = foundUser.username;
				session._id = foundUser._id
				// 
				res.redirect('/');
			} else{
				res.redirect('/login?password=invalid')
			}
		}
	})
})

app.listen(6005, () => {
	console.log(`http://localhost:6005`);
});

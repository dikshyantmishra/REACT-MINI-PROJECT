// Usage: npm run seed   -> inserts sample books and an admin account
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const LibraryData = require('../models/LibraryData');

const books = [
  { title: 'Clean Code', author: 'Robert C. Martin', isbn: '978-0132350884', category: 'Programming', publisher: 'Prentice Hall', year: 2008, totalCopies: 4, description: 'A handbook of agile software craftsmanship.' },
  { title: 'Introduction to Algorithms', author: 'Thomas H. Cormen', isbn: '978-0262033848', category: 'Algorithms', publisher: 'MIT Press', year: 2009, totalCopies: 3, description: 'Comprehensive textbook on algorithms.' },
  { title: 'Eloquent JavaScript', author: 'Marijn Haverbeke', isbn: '978-1593279509', category: 'Web Development', publisher: 'No Starch Press', year: 2018, totalCopies: 5, description: 'A modern introduction to JavaScript.' },
  { title: 'Learning React', author: 'Alex Banks', isbn: '978-1492051725', category: 'Web Development', publisher: "O'Reilly", year: 2020, totalCopies: 3, description: 'Modern patterns for developing React apps.' },
  { title: 'Database System Concepts', author: 'Abraham Silberschatz', isbn: '978-0078022159', category: 'Database', publisher: 'McGraw-Hill', year: 2019, totalCopies: 2, description: 'Fundamentals of database systems.' },
  { title: 'Operating System Concepts', author: 'Abraham Silberschatz', isbn: '978-1119800361', category: 'Operating Systems', publisher: 'Wiley', year: 2021, totalCopies: 3, description: 'The dinosaur book on operating systems.' },
];

(async () => {
  await connectDB();
  const email = (process.env.ADMIN_EMAILS || 'admin@library.com').split(',')[0].trim();
  if (!(await User.findOne({ email }))) {
    await User.create({ name: 'Library Admin', email, password: 'admin123', role: 'admin' });
    console.log(`Admin created: ${email} / admin123 (change this password!)`);
  }
  for (const b of books) {
    if (!(await LibraryData.findOne({ isbn: b.isbn }))) await LibraryData.create(b);
  }
  console.log(`Seed complete. Books in library_data: ${await LibraryData.countDocuments()}`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });

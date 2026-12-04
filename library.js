const express = require('express');
const mongoose = require('mongoose');
const LibraryData = require('../models/LibraryData');
const Loan = require('../models/Loan');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
const LOAN_DAYS = 14;

const validId = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  next();
};

// GET /api/library  (search, category filter) - any logged in user
router.get('/', protect, async (req, res, next) => {
  try {
    const { q, category } = req.query;
    const filter = {};
    if (category) filter.category = String(category);
    if (q) {
      const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: rx }, { author: rx }, { isbn: rx }, { category: rx }];
    }
    const books = await LibraryData.find(filter).sort({ createdAt: -1 });
    res.json(books);
  } catch (err) {
    next(err);
  }
});

// GET /api/library/stats - dashboard numbers
router.get('/stats', protect, async (req, res, next) => {
  try {
    const [agg] = await LibraryData.aggregate([
      { $group: { _id: null, titles: { $sum: 1 }, copies: { $sum: '$totalCopies' }, available: { $sum: '$availableCopies' } } },
    ]);
    const borrowed = await Loan.countDocuments({ returnedAt: null });
    res.json({
      titles: agg?.titles || 0,
      copies: agg?.copies || 0,
      available: agg?.available || 0,
      borrowed,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/library/loans/mine - the logged in user's loans
router.get('/loans/mine', protect, async (req, res, next) => {
  try {
    const loans = await Loan.find({ user: req.user._id }).populate('book', 'title author isbn').sort({ issuedAt: -1 });
    res.json(loans);
  } catch (err) {
    next(err);
  }
});

// GET /api/library/:id
router.get('/:id', protect, validId, async (req, res, next) => {
  try {
    const book = await LibraryData.findById(req.params.id);
    if (!book) return res.status(404).json({ message: 'Record not found' });
    res.json(book);
  } catch (err) {
    next(err);
  }
});

// POST /api/library  (insertion) - admin only
router.post('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const book = await LibraryData.create({ ...req.body, addedBy: req.user._id });
    res.status(201).json(book);
  } catch (err) {
    next(err);
  }
});

// PUT /api/library/:id - admin only
router.put('/:id', protect, authorize('admin'), validId, async (req, res, next) => {
  try {
    const book = await LibraryData.findById(req.params.id);
    if (!book) return res.status(404).json({ message: 'Record not found' });
    const allowed = ['title', 'author', 'isbn', 'category', 'publisher', 'year', 'description', 'totalCopies'];
    const borrowedNow = book.totalCopies - book.availableCopies;
    allowed.forEach((k) => {
      if (req.body[k] !== undefined) book[k] = req.body[k];
    });
    if (book.totalCopies < borrowedNow) {
      return res.status(400).json({ message: `Total copies cannot be below the ${borrowedNow} copies currently borrowed` });
    }
    book.availableCopies = book.totalCopies - borrowedNow;
    await book.save();
    res.json(book);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/library/:id (deletion) - admin only
router.delete('/:id', protect, authorize('admin'), validId, async (req, res, next) => {
  try {
    const active = await Loan.countDocuments({ book: req.params.id, returnedAt: null });
    if (active > 0) return res.status(409).json({ message: 'Cannot delete: book is currently borrowed' });
    const book = await LibraryData.findByIdAndDelete(req.params.id);
    if (!book) return res.status(404).json({ message: 'Record not found' });
    await Loan.deleteMany({ book: req.params.id });
    res.json({ message: 'Record deleted', id: req.params.id });
  } catch (err) {
    next(err);
  }
});

// POST /api/library/:id/borrow - members & admins
router.post('/:id/borrow', protect, validId, async (req, res, next) => {
  try {
    const already = await Loan.findOne({ user: req.user._id, book: req.params.id, returnedAt: null });
    if (already) return res.status(409).json({ message: 'You have already borrowed this book' });

    // atomic decrement avoids going below zero
    const book = await LibraryData.findOneAndUpdate(
      { _id: req.params.id, availableCopies: { $gt: 0 } },
      { $inc: { availableCopies: -1 } },
      { new: true }
    );
    if (!book) {
      const exists = await LibraryData.exists({ _id: req.params.id });
      return res.status(exists ? 409 : 404).json({ message: exists ? 'No copies available' : 'Record not found' });
    }
    const dueDate = new Date(Date.now() + LOAN_DAYS * 24 * 60 * 60 * 1000);
    const loan = await Loan.create({ user: req.user._id, book: book._id, dueDate });
    res.status(201).json({ loan, book });
  } catch (err) {
    next(err);
  }
});

// POST /api/library/:id/return
router.post('/:id/return', protect, validId, async (req, res, next) => {
  try {
    const loan = await Loan.findOneAndUpdate(
      { user: req.user._id, book: req.params.id, returnedAt: null },
      { returnedAt: new Date() },
      { new: true }
    );
    if (!loan) return res.status(404).json({ message: 'No active loan found for this book' });
    const book = await LibraryData.findByIdAndUpdate(req.params.id, { $inc: { availableCopies: 1 } }, { new: true });
    res.json({ loan, book });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

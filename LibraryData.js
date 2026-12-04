const mongoose = require('mongoose');

/**
 * Library record (book). Stored in the `library_data` collection
 * of the `librarysystem` database, as required by the assignment.
 */
const librarySchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 150 },
    author: { type: String, required: [true, 'Author is required'], trim: true, maxlength: 100 },
    isbn: {
      type: String,
      required: [true, 'ISBN is required'],
      unique: true,
      trim: true,
      match: [/^[0-9-]{10,17}$/, 'ISBN must be 10-17 digits (hyphens allowed)'],
    },
    category: { type: String, trim: true, default: 'General' },
    publisher: { type: String, trim: true, default: '' },
    year: { type: Number, min: [1000, 'Invalid year'], max: [new Date().getFullYear() + 1, 'Invalid year'] },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    totalCopies: { type: Number, required: true, min: [1, 'At least 1 copy is required'], default: 1 },
    availableCopies: { type: Number, min: [0, 'Available copies cannot be negative'] },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'library_data' }
);

librarySchema.pre('validate', function (next) {
  if (this.isNew && (this.availableCopies === undefined || this.availableCopies === null)) {
    this.availableCopies = this.totalCopies;
  }
  if (this.availableCopies > this.totalCopies) {
    return next(new Error('Available copies cannot exceed total copies'));
  }
  next();
});

librarySchema.index({ title: 'text', author: 'text', category: 'text' });

module.exports = mongoose.model('LibraryData', librarySchema);

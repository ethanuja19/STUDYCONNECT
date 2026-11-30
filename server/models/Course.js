const mongoose = require('mongoose');

const resourceLinkSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 120 },
    url: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { _id: true }
);

const downloadableFileSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true, trim: true },
    originalName: { type: String, required: true, trim: true },
    size: { type: Number, default: 0 },
    mimeType: { type: String, default: 'application/octet-stream' },
  },
  { _id: true }
);

const lessonSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Lesson title is required'],
      trim: true,
      maxlength: [160, 'Lesson title cannot exceed 160 characters'],
    },
    order: { type: Number, default: 0 },
    durationMinutes: { type: Number, default: 5, min: 0 },
    isFreePreview: { type: Boolean, default: false },
    contentType: {
      type: String,
      enum: ['text', 'video', 'mixed'],
      default: 'mixed',
    },
    textContent: { type: String, default: '' },
    videoUrl: { type: String, default: '', trim: true },
    resourceLinks: { type: [resourceLinkSchema], default: [] },
    downloadableFiles: { type: [downloadableFileSchema], default: [] },
  },
  { timestamps: true }
);

const sectionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Section title is required'],
      trim: true,
      maxlength: [140, 'Section title cannot exceed 140 characters'],
    },
    order: { type: Number, default: 0 },
    lessons: { type: [lessonSchema], default: [] },
  },
  { timestamps: true }
);

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Course title is required'],
      trim: true,
      minlength: [3, 'Course title must be at least 3 characters'],
      maxlength: [140, 'Course title cannot exceed 140 characters'],
    },
    shortDescription: {
      type: String,
      required: [true, 'Short description is required'],
      trim: true,
      maxlength: [260, 'Short description cannot exceed 260 characters'],
    },
    description: {
      type: String,
      required: [true, 'Full description is required'],
      trim: true,
    },
    thumbnail: {
      type: String,
      default: '',
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    skillLevel: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      default: 'Beginner',
    },
    learningOutcomes: {
      type: [String],
      default: [],
    },
    requirements: {
      type: [String],
      default: [],
    },
    sections: {
      type: [sectionSchema],
      default: [],
    },
    subscriptionPrice: {
      type: Number,
      required: [true, 'Subscription price is required'],
      min: [0, 'Subscription price cannot be negative'],
    },
    billingPeriod: {
      type: String,
      enum: ['monthly', 'quarterly', 'yearly'],
      default: 'monthly',
    },
    status: {
      type: String,
      enum: ['Draft', 'Published', 'Unpublished'],
      default: 'Draft',
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    subscriberCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

courseSchema.index({ title: 'text', shortDescription: 'text', category: 'text' });
courseSchema.index({ status: 1, category: 1, skillLevel: 1 });

module.exports = mongoose.model('Course', courseSchema);

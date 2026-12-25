import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const opts = { timestamps: true, versionKey: false };

export const User = model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  phone: { type: String, required: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['passenger', 'admin'], default: 'passenger' },
}, opts));

export const Ticket = model('Ticket', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  code: { type: String, unique: true, required: true },
  from: String, to: String, passengers: Number, fare: Number,
  status: { type: String, enum: ['active', 'used', 'cancelled'], default: 'active' },
}, opts));

export const Complaint = model('Complaint', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  station: String,
  message: String,
  status: { type: String, enum: ['open', 'resolved'], default: 'open' },
}, opts));

// Monitoring history; MongoDB deletes readings after 24 hours.
export const Reading = model('Reading', new Schema({
  at: { type: Date, expires: 86400 },
  station: String,
  occupancy: Number,
}, { versionKey: false }).index({ station: 1, at: -1 }));

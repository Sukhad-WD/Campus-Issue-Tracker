import { Response } from 'express';
import mongoose from 'mongoose';
import Issue from '../models/Issue';
import { AuthRequest } from '../middleware/authMiddleware';

// Puts a backslash before characters that have a special meaning in a regex
// (. * + ? ^ $ { } ( ) | [ ] \) so the user's search text is treated as plain text.
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The only statuses an issue is allowed to have (must match the Issue model).
const ALLOWED_STATUSES = ['Open', 'In Progress', 'Resolved'];

// @desc    Create new issue
// @route   POST /api/issues
// @access  Private
export const createIssue = async (req: AuthRequest, res: Response) => {
  const { title, category, description, location, priority, imageUrl } = req.body;

  try {
    const issue = await Issue.create({
      title,
      category,
      description,
      location,
      priority,
      imageUrl,
      reportedBy: req.user?._id,
    });

    res.status(201).json(issue);
  } catch (error: any) {
    // Bad input (missing title, unknown category, ...) is the user's mistake: answer 400, not a 500 crash.
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    throw error; // anything else is a real server problem; Express reports it as a 500
  }
};

// @desc    Get all issues (Admin or User's own)
// @route   GET /api/issues
// @access  Private
export const getIssues = async (req: AuthRequest, res: Response) => {
  const { status, category, keyword } = req.query;
  
  const query: any = {};

  // If not admin, only show their own issues
  if (req.user?.role !== 'admin') {
    query.reportedBy = req.user?._id;
  }

  if (status) query.status = status;
  if (category) query.category = category;
  if (keyword) {
    // String(...) also protects against ?keyword=a&keyword=b (which arrives as an array)
    const safeKeyword = escapeRegex(String(keyword));
    query.$or = [
      { title: { $regex: safeKeyword, $options: 'i' } },
      { description: { $regex: safeKeyword, $options: 'i' } }
    ];
  }

  const issues = await Issue.find(query).populate('reportedBy', 'username email').sort({ createdAt: -1 });
  res.json(issues);
};

// @desc    Update issue status
// @route   PUT /api/issues/:id/status
// @access  Private/Admin
export const updateIssueStatus = async (req: AuthRequest, res: Response) => {
  const { status } = req.body;

  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ message: `Status must be one of: ${ALLOWED_STATUSES.join(', ')}` });
  }

  // An id that is not even shaped like a MongoDB id cannot exist, so answer 404 instead of crashing.
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: 'Issue not found' });
  }

  const issue = await Issue.findById(req.params.id);

  if (!issue) {
    return res.status(404).json({ message: 'Issue not found' });
  }

  issue.status = status;
  const updatedIssue = await issue.save();
  res.json(updatedIssue);
};

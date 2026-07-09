import { getStudentContext } from '../services/studentDataService.js';
import { generateChatbotResponse, buildGreeting, buildScopeResponse } from '../services/chatbotServiceV2.js';

function ensureStudentAccess(req, res) {
  if (req.user.role !== 'student') {
    res.status(403).json({
      status: 'error',
      message: 'Student assistant is available for student accounts only.'
    });
    return false;
  }

  const requestedUserId = req.body?.user_id || req.body?.userId;
  if (requestedUserId && String(requestedUserId) !== String(req.user.id)) {
    res.status(403).json({
      status: 'error',
      message: 'You can only access your own student data.'
    });
    return false;
  }

  return true;
}

export const getChatContext = async (req, res) => {
  try {
    if (!ensureStudentAccess(req, res)) return;

    const context = await getStudentContext(req.user.id);

    res.status(200).json({
      status: 'success',
      data: {
        greeting: buildGreeting(context),
        profile: {
          name: context.profile.name,
          studentId: context.profile.studentId,
          program: context.profile.program
        },
        suggestions: [
          'Show my attendance',
          'Show my timetable',
          'Show my results',
          'Any pending fees?',
          'Show available courses',
          'Latest notices',
          'Upcoming exams',
          'Show my enrolled courses'
        ],
        scopeMessage: buildScopeResponse()
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
};

export const handleChat = async (req, res) => {
  try {
    if (!ensureStudentAccess(req, res)) return;

    const message = (req.body.message || req.body.question || '').trim();
    if (!message) {
      return res.status(400).json({
        status: 'error',
        message: 'Message is required.'
      });
    }

    const context = await getStudentContext(req.user.id);
    const history = Array.isArray(req.body.history) ? req.body.history.slice(-12) : [];
    const answer = await generateChatbotResponse(message, context, history);

    res.status(200).json({
      status: 'success',
      answer,
      reply: answer,
      suggestions: [
        'Show my attendance',
        'Show my timetable',
        'Show my results',
        'Any pending fees?',
        'Show available courses',
        'Latest notices',
        'Upcoming exams',
        'Show my enrolled courses'
      ]
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
};

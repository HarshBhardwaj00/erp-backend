import mongoose from 'mongoose';
import User from '../models/User.js';
import Enrollment from '../models/Enrollment.js';
import Progress from '../models/Progress.js';
import LiveClass from '../models/LiveClass.js';
import Notification from '../models/Notification.js';
import Batch from '../models/Batch.js';
import { meetingManager } from '../utils/meetingProvider.js';


// @desc Get Parent Dashboard
// @route GET /api/parent/dashboard
// @access Private (Parent)
export const getParentDashboard = async (req, res) => {
  try {
    const studentId = req.user.parentInfo?.studentId;

    if (!studentId) {
      return res.status(404).json({
        status: 'error',
        message: 'No student linked to this parent account'
      });
    }

    const student = await User.findById(studentId);

    const studentBatch = await Batch.findOne({ students: studentId });
    const batchCourseIds = studentBatch ? studentBatch.courses : [];

    const enrollments = await Enrollment.find({
      studentId,
      courseId: { $in: batchCourseIds }
    }).populate('courseId');

    const totalCourses = enrollments.length;

    const avgProgress =
      totalCourses > 0
        ? Math.round(
            enrollments.reduce((sum, e) => sum + e.progress, 0) /
              totalCourses
          )
        : 0;

    const completedCourses = enrollments.filter(
      e => e.status === 'completed'
    ).length;

    res.status(200).json({
      status: 'success',
      data: {
        student: {
          id: student._id,
          name: student.name,
          email: student.email
        },
        stats: {
          totalCourses,
          avgProgress,
          completedCourses
        },
        enrollments
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
};

// @desc Get Child Progress
// @route GET /api/parent/progress
// @access Private (Parent)
export const getParentProgress = async (req, res) => {
  try {
    const studentId = req.user.parentInfo?.studentId;

    const studentBatch = await Batch.findOne({ students: studentId });
    const batchCourseIds = studentBatch ? studentBatch.courses : [];

    const progress = await Progress.find({
      student: studentId,
      course: { $in: batchCourseIds }
    }).populate('course');

    res.status(200).json({
      status: 'success',
      data: progress
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
};

// @desc Get Child Attendance
// @route GET /api/parent/attendance
// @access Private (Parent)
export const getParentAttendance = async (req, res) => {
  try {
    const studentId = req.user.parentInfo?.studentId;

    const studentBatch = await Batch.findOne({ students: studentId });
    const batchCourseIds = studentBatch ? studentBatch.courses : [];

    const enrollments = await Enrollment.find({
      studentId,
      courseId: { $in: batchCourseIds }
    }).populate('courseId');

    const attendance = enrollments.map(enrollment => ({
      course: enrollment.courseId?.title,
      progress: enrollment.progress,
      status: enrollment.status,
      lastAccessedDate: enrollment.lastAccessedDate
    }));

    res.status(200).json({
      status: 'success',
      data: attendance
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
};

// @desc Get Parent Notifications
// @route GET /api/parent/notifications
// @access Private (Parent)
export const getParentNotifications = async (req, res) => {
  try {
    const dbNotifs = await Notification.find({ recipient: req.user.id }).sort({ createdAt: -1 });
    const formattedDbNotifs = dbNotifs.map(n => ({
      id: n._id.toString(),
      title: n.title,
      message: n.message,
      type: n.type,
      section: n.section,
      courseName: n.courseName,
      createdAt: n.createdAt.toISOString()
    }));

    const studentId = req.user.parentInfo?.studentId;
    const student = studentId ? await User.findById(studentId) : null;
    const childName = student?.name || 'Your child';

    const enrollments = studentId
      ? await Enrollment.find({ studentId }).populate('courseId')
      : [];

    const generalNotifications = [
      {
        id: 'g1',
        title: 'Upcoming Academy Holiday',
        message: 'The academy will remain closed on 15th August in observance of Independence Day. Online sessions will resume from 16th August.',
        type: 'info',
        section: 'general',
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString() // 2 hours ago
      },
      {
        id: 'g2',
        title: 'Final Exam Notice',
        message: 'The upcoming CA Foundation and Intermediate examination schedules have been published. Please check the notices tab or contact your mentor for registration details.',
        type: 'warning',
        section: 'general',
        createdAt: new Date(Date.now() - 3600000 * 24).toISOString() // 1 day ago
      },
      {
        id: 'g3',
        title: 'System Update Completed',
        message: 'The student portal system upgrade has completed successfully. You will experience faster load times and the new EduBot helper interface.',
        type: 'success',
        section: 'general',
        createdAt: new Date(Date.now() - 3600000 * 48).toISOString() // 2 days ago
      }
    ];

    const courseNotifications = [];
    if (enrollments && enrollments.length > 0) {
      enrollments.forEach((enrollment, index) => {
        const courseTitle = enrollment.courseId?.title || 'Course';

        // Notification 1: Assignment pending
        courseNotifications.push({
          id: `p1-${index}`,
          title: `Assignment Pending: ${childName}`,
          message: `${childName} has a pending assignment in "${courseTitle}" due this week. Please check their progress portal.`,
          type: 'info',
          section: 'course',
          courseName: courseTitle,
          createdAt: new Date(Date.now() - 3600000 * 3).toISOString() // 3 hours ago
        });

        // Notification 2: Child performance update
        courseNotifications.push({
          id: `p2-${index}`,
          title: `Weekly Progress Update: ${childName}`,
          message: `${childName} has completed ${enrollment.progress}% of the syllabus in "${courseTitle}" with active engagement.`,
          type: 'success',
          section: 'course',
          courseName: courseTitle,
          createdAt: new Date(Date.now() - 3600000 * 20).toISOString() // 20 hours ago
        });

        // Notification 3: Live class reminder
        courseNotifications.push({
          id: `p3-${index}`,
          title: `Live Class Scheduled for ${childName}`,
          message: `A live interactive class for "${courseTitle}" is scheduled tomorrow. Please ensure ${childName} joins the session on time.`,
          type: 'info',
          section: 'course',
          courseName: courseTitle,
          createdAt: new Date(Date.now() - 3600000 * 10).toISOString() // 10 hours ago
        });

        // Notification 4: Academic alerts (low activity/attendance)
        if (enrollment.progress < 25) {
          courseNotifications.push({
            id: `p4-${index}`,
            title: `Academic Alert: Low Attendance`,
            message: `${childName}'s lecture attendance/activity log in "${courseTitle}" is currently under 75%. Please encourage regular class attendance.`,
            type: 'warning',
            section: 'course',
            courseName: courseTitle,
            createdAt: new Date(Date.now() - 3600000 * 48).toISOString() // 2 days ago
          });
        }
      });
    } else {
      courseNotifications.push({
        id: 'p-fallback-1',
        title: 'No Active Enrollments',
        message: `${childName} is not currently enrolled in any active course. Please contact administration for course enrollment options.`,
        type: 'warning',
        section: 'course',
        courseName: 'General Academic',
        createdAt: new Date(Date.now() - 3600000).toISOString()
      });
    }

    const allNotifications = [...formattedDbNotifs, ...generalNotifications, ...courseNotifications];

    res.status(200).json({
      status: 'success',
      data: allNotifications
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
};

// @desc Get Child Courses
// @route GET /api/parent/courses
// @access Private (Parent)
export const getParentCourses = async (req, res) => {
  try {
    const studentId = req.user.parentInfo?.studentId;

    if (!studentId) {
      return res.status(404).json({
        status: 'error',
        message: 'No student linked to this parent account'
      });
    }

    const studentBatch = await Batch.findOne({ students: studentId });
    const batchCourseIds = studentBatch ? studentBatch.courses : [];

    const enrollments = await Enrollment.find({
      studentId,
      courseId: { $in: batchCourseIds }
    }).populate('courseId');

    const courses = enrollments.map(enrollment => ({
      enrollmentId: enrollment._id,
      progress: enrollment.progress,
      status: enrollment.status,
      course: enrollment.courseId
    }));

    res.status(200).json({
      status: 'success',
      results: courses.length,
      data: courses
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
};

// @desc Get Child Live Classes
// @route GET /api/parent/live-classes
// @access Private (Parent)
export const getParentLiveClasses = async (req, res) => {
  try {
    const studentId = req.user.parentInfo?.studentId;

    if (!studentId) {
      return res.status(404).json({
        status: 'error',
        message: 'No student linked to this parent account'
      });
    }

    const studentBatch = await Batch.findOne({ students: studentId });
    const batchCourseIds = studentBatch ? studentBatch.courses : [];

    const enrollments = await Enrollment.find({ studentId, courseId: { $in: batchCourseIds } });
    if (!enrollments || enrollments.length === 0) {
      return res.status(200).json({
        status: 'success',
        results: 0,
        data: []
      });
    }

    const courseIds = enrollments.map(e => e.courseId);

    let liveClasses = await LiveClass.find({ courseId: { $in: courseIds } })
      .populate('courseId', 'title')
      .populate('teacherId', 'name')
      .sort({ startTime: 1 });

    // Auto-seed mock data in development mode if no live classes exist
    if (liveClasses.length === 0 && process.env.NODE_ENV === 'development') {
      const teacher = await User.findOne({ role: 'teacher' });
      const teacherId = teacher ? teacher._id : new mongoose.Types.ObjectId();
      
      const now = new Date();
      const mockClasses = [
        {
          title: 'Advanced Mongoose Queries & Virtuals',
          description: 'A deep dive into MongoDB aggregation framework, indexing, and virtual fields.',
          courseId: courseIds[0],
          teacherId,
          meetingLink: 'https://zoom.us/j/9876543210',
          startTime: new Date(now.getTime() - 15 * 60 * 1000), // Started 15 mins ago
          endTime: new Date(now.getTime() + 45 * 60 * 1000),   // Ends in 45 mins
          status: 'live'
        },
        {
          title: 'React Performance Optimization Masterclass',
          description: 'Learn when and how to use useMemo, useCallback, and React.memo.',
          courseId: courseIds[0],
          teacherId,
          meetingLink: 'https://zoom.us/j/9876543211',
          startTime: new Date(now.getTime() + 24 * 60 * 60 * 1000), // Tomorrow
          endTime: new Date(now.getTime() + 25.5 * 60 * 60 * 1000),
          status: 'scheduled'
        },
        {
          title: 'Introduction to Express Middleware',
          description: 'Understanding application-level, router-level, and error-handling middleware.',
          courseId: courseIds[0],
          teacherId,
          meetingLink: 'https://zoom.us/j/9876543212',
          startTime: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
          endTime: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000 + 90 * 60 * 1000),
          status: 'completed'
        }
      ];

      // If there's a second course, allocate one of the mock classes to it
      if (courseIds.length > 1) {
        mockClasses[1].courseId = courseIds[1];
      }

      await LiveClass.insertMany(mockClasses);

      // Re-fetch populated classes
      liveClasses = await LiveClass.find({ courseId: { $in: courseIds } })
        .populate('courseId', 'title')
        .populate('teacherId', 'name')
        .sort({ startTime: 1 });
    }

    const formattedClasses = liveClasses.map(lc => {
      const lcObj = lc.toObject();
      if (lcObj.meetingLink && !lcObj.meetingLink.startsWith('http')) {
        lcObj.meetingLink = meetingManager.getUrl(lcObj.meetingLink);
      }
      return lcObj;
    });

    res.status(200).json({
      status: 'success',
      results: formattedClasses.length,
      data: formattedClasses
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
};
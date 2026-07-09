import { ATTENDANCE_THRESHOLD } from './studentDataService.js';
import Course from '../models/Course.js';
import Module from '../models/Module.js';
import StudyMaterial from '../models/StudyMaterial.js';

function formatDate(value) {
  if (!value) return 'Not available';
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
}

function matchesIntent(message, keywords) {
  const normalized = message.toLowerCase();
  return keywords.some((keyword) => normalized.includes(keyword));
}

function firstName(context) {
  return context.profile.name?.split(' ')[0] || 'there';
}

function buildGreeting(context) {
  return `Hi ${firstName(context)}! How can I help you today?`;
}

function buildFarewell(context) {
  return `Have a great day, ${firstName(context)}! See you again.`;
}

function buildThanksResponse() {
  return "You're welcome! Feel free to ask if you need anything else.";
}

function buildScopeResponse() {
  return 'I can help you with academic and ERP-related information such as attendance, courses, results, fees, notices, and schedules.';
}

function buildFallbackResponse() {
  return "I'm currently focused on helping with ERP and academic queries.";
}

function buildAttendanceResponse(context, courseIndex = null) {
  const { attendance } = context;

  if (!attendance.hasRecords) {
    return 'No live class attendance records are available yet. Once your classes are scheduled and tracked, I can show your attendance here.';
  }

  if (courseIndex != null && context.courses.enrolled[courseIndex]) {
    const course = context.courses.enrolled[courseIndex];
    const match = attendance.subjectWise.find((item) => item.course === course.title);
    if (match) {
      return `For **${course.title}**, your attendance is **${match.percentage ?? 0}%** (${match.attendedClasses}/${match.totalClasses} classes attended).`;
    }
  }

  const subjectLines = attendance.subjectWise
    .filter((item) => item.totalClasses > 0)
    .map(
      (item) =>
        `- ${item.course}: ${item.attendedClasses}/${item.totalClasses} classes (${item.percentage}%)`
    )
    .join('\n');

  let response = `Your current attendance is **${attendance.percentage}%** (${attendance.attendedClasses}/${attendance.totalClasses} classes attended).`;

  if (attendance.isLow) {
    response += `\n\nYour attendance is below the recommended level of ${ATTENDANCE_THRESHOLD}%. I suggest attending more classes to stay on track.`;
  } else {
    response += '\n\nYour attendance is good. Try to maintain it above 75%.';
  }

  if (subjectLines) {
    response += `\n\n**Subject-wise attendance:**\n${subjectLines}`;
  }

  return response;
}

function buildCoursesResponse(context) {
  if (!context.courses.count) {
    return 'You are not enrolled in any courses yet. Browse available courses from the Courses section to get started.';
  }

  const courseLines = context.courses.enrolled
    .map(
      (course, index) =>
        `${index + 1}. **${course.title}** (${course.category}) - ${course.progress}% complete, status: ${course.status}`
    )
    .join('\n');

  return `You are enrolled in **${context.courses.count}** course${context.courses.count > 1 ? 's' : ''}:\n\n${courseLines}\n\n**Summary:** ${context.courses.inProgress} in progress, ${context.courses.completed} completed.`;
}

function buildCourseDetailResponse(context, courseIndex = 0) {
  const course = context.courses.enrolled[courseIndex];
  if (!course) return buildCoursesResponse(context);

  return [
    `**${course.title}**`,
    `- Category: ${course.category || 'Not available'}`,
    `- Instructor: ${course.instructor || 'Not assigned yet'}`,
    `- Progress: ${course.progress ?? 0}%`,
    `- Status: ${course.status || 'Not available'}`
  ].join('\n');
}

function buildAssignmentsResponse(context) {
  const { assignments } = context;

  if (!assignments.total) {
    return 'No assignments are recorded for your enrolled courses yet.';
  }

  const pendingItems = assignments.items
    .filter((item) => !item.submitted)
    .map((item) => {
      const deadline = item.dueDate ? `, due ${formatDate(item.dueDate)}` : '';
      return `- ${item.title} (${item.course})${deadline}`;
    })
    .join('\n');

  let response = `You have **${assignments.pending}** pending and **${assignments.completed}** completed assignment${assignments.total > 1 ? 's' : ''} out of ${assignments.total} total.`;

  if (assignments.upcomingDeadlines.length) {
    const nextDeadline = assignments.upcomingDeadlines[0];
    response += `\n\nYour next deadline is **${nextDeadline.title}** in ${nextDeadline.course} on ${formatDate(nextDeadline.dueDate)}.`;
  }

  if (pendingItems) {
    response += `\n\n**Pending assignments:**\n${pendingItems}`;
  } else {
    response += '\n\nYou have no pending assignments right now. Great job staying on top of your work!';
  }

  return response;
}

function buildPerformanceResponse(context) {
  const { tests } = context;

  if (!tests.testsAttempted) {
    return 'No test or quiz attempts are recorded yet. Once you complete tests, I can analyze your performance here.';
  }

  const subjectLines = tests.subjectWise
    .map(
      (item) =>
        `- ${item.subject}: ${item.averageMarks}% average across ${item.testsAttempted} test${item.testsAttempted > 1 ? 's' : ''}`
    )
    .join('\n');

  let response = `You have attempted **${tests.testsAttempted}** tests with an overall average of **${tests.averageMarks}%**.`;

  if (tests.weakestSubject) {
    response += `\n\n**Needs improvement:** ${tests.weakestSubject}`;
  }

  if (tests.strongestSubject && tests.strongestSubject !== tests.weakestSubject) {
    response += `\n**Strongest area:** ${tests.strongestSubject}`;
  }

  response += `\n\n**Subject-wise performance:**\n${subjectLines}`;
  return response;
}

function buildProgressResponse(context) {
  if (!context.learningProgress.length) {
    return 'No learning progress is recorded yet. Start watching course videos to build your progress.';
  }

  const progressLines = context.learningProgress
    .map(
      (item) =>
        `- **${item.course}**: ${item.completionPercentage}% complete (${item.completedVideos}/${item.totalVideos} videos, ${item.completedModules}/${item.totalModules} modules)`
    )
    .join('\n');

  let response = `Here is your learning progress:\n\n${progressLines}`;

  if (context.weakAreas.length) {
    response += `\n\n**Areas to improve:** ${context.weakAreas.join(', ')}`;
  }

  const suggestion = context.suggestions.find((item) => item.includes('progress') || item.includes('improving'));
  if (suggestion) {
    response += `\n\n**Suggestion:** ${suggestion}`;
  }

  return response;
}

function buildScheduleResponse(context) {
  const { timetable } = context;

  if (!timetable.nextClass) {
    return 'No upcoming classes are scheduled for your enrolled courses right now.';
  }

  const nextClass = timetable.nextClass;
  let response = `Your next class is **${nextClass.title}** (${nextClass.course}) on ${formatDate(nextClass.startTime)}.`;

  if (timetable.upcomingClasses.length > 1) {
    const upcomingLines = timetable.upcomingClasses
      .slice(0, 5)
      .map((item) => `- ${item.title} (${item.course}) - ${formatDate(item.startTime)}`)
      .join('\n');
    response += `\n\n**Upcoming schedule:**\n${upcomingLines}`;
  }

  if (timetable.examSchedule.length) {
    const examLines = timetable.examSchedule
      .slice(0, 3)
      .map((item) => `- ${item.title} (${item.course}) - ${formatDate(item.startTime)}`)
      .join('\n');
    response += `\n\n**Exam schedule:**\n${examLines}`;
  }

  return response;
}

function buildNotificationsResponse(context) {
  if (!context.notifications.length) {
    return 'You have no new notifications right now.';
  }

  const lines = context.notifications
    .slice(0, 8)
    .map((item) => `- ${item.message}`)
    .join('\n');

  return `Here are your latest updates:\n\n${lines}`;
}

function buildProfileResponse(context) {
  const { profile } = context;
  return [
    `**Student profile**`,
    `- Name: ${profile.name}`,
    `- Student ID: ${profile.studentId}`,
    `- Email: ${profile.email}`,
    `- Program: ${profile.program}`,
    `- Department: ${profile.department}`,
    `- Enrollments: ${profile.enrollmentCount}`,
    profile.enrollments.length
      ? `- Courses: ${profile.enrollments.map((item) => item.title).join(', ')}`
      : '- Courses: None yet'
  ].join('\n');
}

function buildSuggestionsResponse(context) {
  if (!context.suggestions.length) {
    return 'You are doing well overall. Keep learning consistently and check back after completing more classes and tests.';
  }

  const lines = context.suggestions.map((item) => `- ${item}`).join('\n');
  return `Based on your current ERP data, here are my recommendations:\n\n${lines}`;
}

function buildFeesResponse(context) {
  const pending = context.payments.filter((item) => item.status === 'pending');
  const paid = context.payments.filter((item) => item.status === 'paid');

  if (!context.payments.length) {
    return 'I could not find any fee records for your account right now.';
  }

  const pendingLines = pending
    .slice(0, 5)
    .map((item) => `- ${item.course || 'Course'}: ${item.amount ? `₹${item.amount}` : 'Amount not available'} (${item.status})`)
    .join('\n');

  return [
    `You have **${pending.length}** pending fee item${pending.length === 1 ? '' : 's'} and **${paid.length}** completed payment${paid.length === 1 ? '' : 's'}.`,
    pendingLines ? `\n**Pending items:**\n${pendingLines}` : '',
    'If you want, I can also show your payment history.'
  ].filter(Boolean).join('\n');
}

function buildLibraryResponse(context) {
  const { library } = context;
  if (!library || !library.issuedBooks || !library.issuedBooks.length) {
    return 'You have no books currently issued from the library.';
  }

  const bookLines = library.issuedBooks
    .map((book) => {
      const fineText = book.fine > 0 ? ` (Overdue, Fine: ₹${book.fine})` : '';
      return `- **${book.title}** by *${book.author}*\n  - Status: ${book.status}${fineText}\n  - Due Date: ${new Date(book.dueDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}`;
    })
    .join('\n');

  return `### Library Status 📚\n\nYou have **${library.totalBooksIssued}** books issued, with **${library.overdueCount}** overdue.\n\n${bookLines}${library.totalFine > 0 ? `\n\n**Total Fine Due:** ₹${library.totalFine}` : ''}`;
}

function buildCertificatesResponse(context) {
  const { certificates } = context;
  if (!certificates || !certificates.length) {
    return 'You do not have any certificates issued yet. Complete your courses or pass assessments to earn certifications.';
  }

  const certLines = certificates
    .map((cert) => {
      return `- **${cert.title}**\n  - Credential ID: \`${cert.credentialId}\`\n  - Issued on: ${new Date(cert.issueDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}`;
    })
    .join('\n');

  return `### Earned Certificates 🎓\n\nHere are your available certificates and credentials:\n\n${certLines}`;
}

function buildCalendarResponse(context) {
  const { academicCalendar } = context;
  if (!academicCalendar || !academicCalendar.length) {
    return 'No academic calendar events found for the current semester.';
  }

  const calLines = academicCalendar
    .map((item) => {
      const emoji = item.type === 'holiday' ? '🎉' : item.type === 'exam' ? '📝' : '📅';
      return `- ${emoji} **${item.event}** - ${new Date(item.date).toLocaleDateString('en-IN', { dateStyle: 'medium' })}`;
    })
    .join('\n');

  return `### Academic Calendar 📅\n\nKey academic milestones and events for the current term:\n\n${calLines}`;
}

function buildEventsResponse(context) {
  const { events } = context;
  if (!events || !events.length) {
    return 'There are no upcoming campus events scheduled right now.';
  }

  const eventLines = events
    .map((event) => {
      return `- **${event.name}**\n  - 📅 **Date:** ${new Date(event.date).toLocaleDateString('en-IN', { dateStyle: 'medium' })}\n  - 🕒 **Time:** ${event.time}\n  - 📍 **Venue:** ${event.venue}\n  - *Description:* ${event.description}`;
    })
    .join('\n');

  return `### Upcoming Campus Events 🎭\n\nDon't miss these upcoming events and activities on campus:\n\n${eventLines}`;
}

function buildHelpResponse() {
  return 'I can help with ERP and student-related queries like attendance, courses, fees, timetable, results, notices, assignments, exams, progress, library, certificates, events, calendar, profile, and enrolled courses.';
}

function extractCourseIndex(message) {
  const normalized = message.toLowerCase();
  if (matchesIntent(normalized, ['first one', 'first course', 'first class'])) return 0;
  if (matchesIntent(normalized, ['second one', 'second course'])) return 1;
  if (matchesIntent(normalized, ['third one', 'third course'])) return 2;

  const ordinalMatch = normalized.match(/(\d+)(st|nd|rd|th)\s+(course|one|class)/);
  if (ordinalMatch) return Number(ordinalMatch[1]) - 1;
  return null;
}

function getGreetingType(message) {
  const normalized = message.trim().toLowerCase();
  if (matchesIntent(normalized, ['thanks', 'thank you', 'thx'])) return 'thanks';
  if (matchesIntent(normalized, ['bye', 'good bye', 'see you', 'see ya'])) return 'bye';
  if (matchesIntent(normalized, ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening']) && normalized.length < 30) {
    return 'greeting';
  }
  return null;
}

function getContextualCourseIndex(history, context) {
  const lastRelevant = [...history].reverse().find((item) => item.role === 'assistant' && /course|courses|enrolled/i.test(item.content || ''));
  if (lastRelevant && context.courses.enrolled.length) return 0;
  return null;
}

function isLearningQuery(message) {
  const msg = message.toLowerCase();
  
  // Learning intent question phrases
  const learningPhrases = [
    'what is', 'explain', 'how does', 'teach me', 'tutorial on', 
    'what are', 'why does', 'definition of', 'concept of', 
    'how to write', 'how to use', 'difference between', 'tell me about',
    'how do i', 'how does a', 'give me an example of', 'give me an overview of'
  ];
  
  if (learningPhrases.some(phrase => msg.includes(phrase))) {
    return true;
  }

  // Specific course/subject academic terms
  const technicalTerms = [
    'machine learning', 'react hook', 'react hooks', 'backpropagation', 
    'binary search', 'python loop', 'python loops', 'scheduling algorithm', 
    'scheduling algorithms', 'cloud computing', 'sql join', 'sql joins', 
    'neural network', 'data science', 'binary tree', 'recursion',
    'big o notation', 'operating system', 'database index', 'database indexes',
    'rest api', 'mvc architecture', 'c++', 'java', 'programming'
  ];

  if (technicalTerms.some(term => msg.includes(term))) {
    return true;
  }

  return false;
}

function extractSubjectTerm(message) {
  let term = message.toLowerCase();
  const cleanups = [
    'what is', 'explain', 'how does', 'teach me', 'tutorial on', 
    'what are', 'why does', 'definition of', 'concept of', 
    'tell me about', 'explain the concept of', 'difference between',
    'how do', 'how does', 'how to use', 'how to write', 'how to',
    'give me an example of', 'give me an overview of'
  ];
  for (const phrase of cleanups) {
    term = term.replace(phrase, '');
  }
  // Remove trailing question mark and extra spaces/punctuation
  term = term.replace(/\b(work|works|run|runs|operate|operates|mean|means|explain|teach|how|why|what|are|is)\b/g, '');
  return term.trim().replace(/[?.,!]/g, '');
}

function getAcademicExplanation(term) {
  const cleanTerm = term.toLowerCase();

  // 1. React Hooks
  if (cleanTerm.includes('react hook') || cleanTerm.includes('react hooks') || cleanTerm.includes('usestate') || cleanTerm.includes('useeffect')) {
    return `### React Hooks Tutorial ⚛️

React Hooks are functions that let you "hook into" React state and lifecycle features from functional components. Introduced in React 16.8, they solved the problems of complex class components, stateful logic reuse, and the "wrapper hell" of render props / higher-order components.

#### ⚙️ Common React Hooks
1. **\`useState\`**: Adds local state to a functional component.
   \`\`\`jsx
   const [count, setCount] = useState(0);
   \`\`\`
2. **\`useEffect\`**: Handles side effects (data fetching, DOM updates, subscriptions).
   \`\`\`jsx
   useEffect(() => {
     console.log("Component mounted / count updated");
   }, [count]); // Dependency array
   \`\`\`
3. **\`useContext\`**: Subscribes to React context without nesting.
   \`\`\`jsx
   const theme = useContext(ThemeContext);
   \`\`\`
4. **\`useRef\`**: References DOM nodes or stores mutable values that don't trigger re-renders.

#### 💡 Best Practices (Rules of Hooks)
- **Only call Hooks at the top level:** Do not call them inside loops, conditions, or nested functions.
- **Only call Hooks from React functions:** Call them only from functional components or custom hooks.

#### ❓ Common Interview Questions
- **Q:** What is the difference between \`useEffect\` with no dependency array, an empty array \`[]\`, and dependencies \`[a, b]\`?
  - *No array:* Runs on every single render.
  - *Empty array:* Runs once (on mount) and cleans up on unmount.
  - *Dependencies:* Runs on mount, and whenever any dependency value changes.

#### 🎓 Related Topics & Next Concepts
- Custom Hooks creation
- \`useMemo\` and \`useCallback\` performance hooks
- Context API vs State Management Libraries (Redux Toolkit, Zustand)`;
  }

  // 2. Machine Learning
  if (cleanTerm.includes('machine learning') || cleanTerm.includes(' ml ') || cleanTerm === 'ml') {
    return `### Machine Learning (ML) Overview 🧠

Machine Learning is a branch of Artificial Intelligence (AI) and computer science which focuses on the use of data and algorithms to imitate the way that humans learn, gradually improving its accuracy over time.

#### 📊 Core Paradigms of Machine Learning
1. **Supervised Learning**: Model is trained on labeled data (input-output pairs).
   - *Algorithms:* Linear Regression, Support Vector Machines (SVM), Decision Trees, Random Forest.
   - *Applications:* Spam detection, house price prediction.
2. **Unsupervised Learning**: Model finds hidden patterns or structures in unlabeled data.
   - *Algorithms:* K-Means Clustering, Principal Component Analysis (PCA), Hierarchical Clustering.
   - *Applications:* Customer segmentation, anomaly detection.
3. **Reinforcement Learning**: Model (agent) learns to behave in an environment by performing actions and receiving rewards or penalties.
   - *Algorithms:* Q-Learning, Deep Q-Networks (DQN).
   - *Applications:* Game AI (AlphaGo), robotics, self-driving cars.

#### ⚙️ The ML Project Lifecycle
\`\`\`
[Data Collection] ➔ [Data Preprocessing] ➔ [Feature Selection] ➔ [Model Training] ➔ [Evaluation] ➔ [Deployment]
\`\`\`

#### ❓ Key Interview Concept
- **Overfitting vs Underfitting:**
  - *Overfitting:* High variance. Model performs well on training data but poorly on test data. Fix: Add more data, simplify model, or apply regularization.
  - *Underfitting:* High bias. Model is too simple to capture the underlying trend. Fix: Choose a more complex model or engineer better features.

#### 🎓 Recommended Next Steps
- Learn about Deep Learning & Neural Networks.
- Learn Feature Engineering and Data Standardization.
- Explore popular ML libraries like Scikit-Learn, TensorFlow, and PyTorch.`;
  }

  // 3. Backpropagation
  if (cleanTerm.includes('backpropagation') || cleanTerm.includes('backprop')) {
    return `### Backpropagation Algorithm Explained 🔄

Backpropagation (short for "backward propagation of errors") is the foundational algorithm used to train Artificial Neural Networks. It is a supervised learning method that calculates the gradient of the loss function with respect to the network's weights.

#### ⚙️ How Backpropagation Works
1. **Forward Pass:** The input is passed through the network's layers. Each node applies weights, a bias, and an activation function. The final output is generated and compared to the true label using a **Loss Function** (e.g., Mean Squared Error).
2. **Backward Pass:** The error is calculated at the output layer. The algorithm then propagates this error *backwards* through the network layer by layer.
3. **Chain Rule of Calculus:** Backpropagation calculates gradients using the Chain Rule:
   $$\\frac{\\partial Loss}{\\partial Weight} = \\frac{\\partial Loss}{\\partial Output} \\times \\frac{\\partial Output}{\\partial Net} \\times \\frac{\\partial Net}{\\partial Weight}$$
4. **Optimization (Gradient Descent):** The weights are updated to decrease the loss:
   $$W_{new} = W_{old} - \\eta \\times \\text{Gradient}$$ (where $\\eta$ is the learning rate).

#### 💻 PyTorch Implementation Example
\`\`\`python
import torch

# Input, weight, and target definition
x = torch.tensor([2.0], requires_grad=True)
w = torch.tensor([1.5], requires_grad=True)
target = torch.tensor([4.0])

# Forward pass
output = x * w
loss = (output - target) ** 2  # Mean Squared Error

# Backward pass (calculates gradients)
loss.backward()

print(f"Loss: {loss.item()}")
print(f"Gradient of w: {w.grad.item()}") # dLoss/dw = 2 * (output - target) * x
\`\`\`

#### ❓ Interview Questions
- **Q: What is the Vanishing Gradient Problem?**
  - *Answer:* In very deep networks, backpropagating gradients through layers using certain activation functions (like Sigmoid or Tanh) can cause gradients to shrink exponentially. This stops early layers from learning. Solution: Use **ReLU** activation functions or batch normalization.

#### 🎓 Related Topics
- Gradient Descent & Optimizers (Adam, SGD)
- Activation Functions (ReLU, Sigmoid, Softmax)
- Weight Initialization Techniques`;
  }

  // 4. Binary Search
  if (cleanTerm.includes('binary search')) {
    return `### Binary Search Algorithm 🔍

Binary Search is a highly efficient search algorithm used to find the position of a target value within a **sorted array**. It works on the principal of **Divide and Conquer**.

#### ⚙️ Search Logic Step-by-Step
1. Compare the target value with the middle element of the sorted array.
2. If the target equals the middle element, return its index.
3. If the target is smaller, repeat search on the left subarray.
4. If the target is larger, repeat search on the right subarray.
5. If the search range is exhausted and the target is not found, return \`-1\`.

#### 📊 Complexity Analysis
- **Time Complexity:**
  - *Best Case:* $O(1)$ (Target is the middle element)
  - *Average/Worst Case:* $O(\\log N)$ (Array size is divided by 2 in each step)
- **Space Complexity:**
  - *Iterative:* $O(1)$ (constant space)
  - *Recursive:* $O(\\log N)$ (call stack space)

#### 💻 Python Code Example
\`\`\`python
def binary_search(arr, target):
    low, high = 0, len(arr) - 1
    
    while low <= high:
        mid = (low + high) // 2
        
        if arr[mid] == target:
            return mid  # Target found
        elif arr[mid] < target:
            low = mid + 1  # Search right half
        else:
            high = mid - 1  # Search left half
            
    return -1  # Target not found

# Usage (Must be sorted!)
data = [2, 5, 8, 12, 16, 23, 38, 56, 72]
print(binary_search(data, 23))  # Output: 5
\`\`\`

#### ❓ Key Interview Question
- **Q: Why does Binary Search require the array to be sorted?**
  - *Answer:* If the array is unsorted, we cannot confidently discard half of the search space. Doing so would risk missing the target, forcing us to use Linear Search ($O(N)$) instead.

#### 🎓 Next Concepts to Learn
- Binary Search Tree (BST)
- Hash Table searches (Average $O(1)$)
- Ternary Search`;
  }

  // 5. Python Loops
  if (cleanTerm.includes('python loop') || cleanTerm.includes('python loops') || cleanTerm.includes('for loop') || cleanTerm.includes('while loop')) {
    return `### Python Loops Guide 🐍

Loops are fundamental control structures in programming that allow you to execute a block of code repeatedly. Python supports two primitive loop commands: **\`for\`** loops and **\`while\`** loops.

#### 🔄 Types of Python Loops
1. **\`for\` Loop:** Used for iterating over a sequence (list, tuple, dictionary, set, string, or range).
   \`\`\`python
   # Iterating over a list
   fruits = ["apple", "banana", "cherry"]
   for fruit in fruits:
       print(fruit)
   \`\`\`
2. **\`while\` Loop:** Executes a block of code as long as a specified condition is \`True\`.
   \`\`\`python
   # Counting loop
   count = 1
   while count <= 5:
       print(count)
       count += 1
   \`\`\`

#### ⚙️ Loop Control Statements
- **\`break\`**: Terminate the loop and transfer execution to the statement immediately following the loop.
- **\`continue\`**: Skip the current iteration and move to the next cycle of the loop.
- **\`else\` block**: Executes code once when the loop completes normally (i.e. without encountering a \`break\`).

#### 💡 Premium Syntax: List Comprehensions
List comprehensions provide a concise way to create lists using an internal loop:
\`\`\`python
# Classic way
squares = []
for x in range(10):
    squares.append(x**2)

# Comprehension shorthand
squares_easy = [x**2 for x in range(10)]
\`\`\`

#### 🎓 Next Concepts to Learn
- Iterators and Generators (\`yield\` keyword)
- Nested loops and optimization
- Infinite loop mitigation techniques`;
  }

  // 6. OS Scheduling
  if (cleanTerm.includes('scheduling algorithm') || cleanTerm.includes('scheduling algorithms') || cleanTerm.includes('cpu scheduling') || cleanTerm.includes('fcfs') || cleanTerm.includes('round robin')) {
    return `### Operating System CPU Scheduling Algorithms 🖥️

CPU Scheduling is the process by which the operating system decides which process in the ready queue gets access to the CPU. The primary goal is to maximize CPU utilization, throughput, and minimize waiting and turnaround times.

#### ⚙️ Core Scheduling Algorithms
1. **First-Come, First-Served (FCFS):** Processes are dispatched in arrival order. Non-preemptive.
   - *Issue:* **Convoy Effect** (short jobs wait behind a single massive job).
2. **Shortest Job First (SJF):** Chooses the process with the shortest CPU burst time.
   - *Benefit:* Proven optimal average waiting time.
   - *Issue:* Starvation of longer jobs.
3. **Round Robin (RR):** Each process gets a small fixed unit of CPU time (time quantum). Preemptive.
   - *Benefit:* Fair, highly responsive.
   - *Issue:* Too small quantum causes heavy context-switching overhead.
4. **Priority Scheduling:** CPU is allocated to the process with the highest priority.
   - *Issue:* Low priority jobs may starve. Fixed by **Aging** (increasing priority over time).

#### 📊 Performance Comparison
| Algorithm | Preemptive | Scheduling Criteria | Key Disadvantage |
|---|---|---|---|
| **FCFS** | No | Arrival Time | High Average Waiting Time |
| **SJF** | Optional | Burst Time | Requires predicting burst time |
| **Round Robin** | Yes | Time Quantum | Sensitive to quantum size |
| **Priority** | Optional | Priority Number | Starvation of low priority jobs |

#### 📝 Interview Question Checklist
- Explain Gantt charts and how to calculate turnaround time ($TA = \\text{Completion Time} - \\text{Arrival Time}$).
- What is context switching and why is it considered overhead?

#### 🎓 Next Concepts to Learn
- Multilevel Queue Scheduling
- Real-Time OS (RTOS) scheduling algorithms
- Thread scheduling vs Process scheduling`;
  }

  // 7. Cloud Computing
  if (cleanTerm.includes('cloud computing') || cleanTerm.includes('iaas') || cleanTerm.includes('paas') || cleanTerm.includes('saas')) {
    return `### Introduction to Cloud Computing ☁️

Cloud Computing is the on-demand delivery of computing services—including servers, storage, databases, networking, software, analytics, and intelligence—over the Internet ("the cloud") with pay-as-you-go pricing.

#### ⚙️ Three Primary Cloud Service Models
1. **IaaS (Infrastructure as a Service):** You rent IT infrastructure—servers, virtual machines (VMs), storage, networks—from a cloud provider.
   - *Examples:* Amazon EC2, Google Compute Engine, Microsoft Azure VMs.
2. **PaaS (Platform as a Service):** Providers supply an environment for building, testing, and managing applications without worrying about infrastructure.
   - *Examples:* Heroku, AWS Elastic Beanstalk, Google App Engine.
3. **SaaS (Software as a Service):** Software application is delivered over the internet, managed fully by the vendor.
   - *Examples:* Microsoft 365, Google Workspace, Salesforce, Slack.

#### 📊 Cloud Deployment Models
- **Public Cloud:** Owned and operated by third-party providers. Shared resources.
- **Private Cloud:** Cloud infrastructure used exclusively by a single business or organization.
- **Hybrid Cloud:** Combines public and private clouds, allowing data and apps to be shared between them.

#### 💡 Core Cloud Architectures
- **Virtualization:** The technology behind partitioning physical hardware to create virtual resource allocations.
- **Containerization (Docker/Kubernetes):** Bundling application code along with its configurations and dependencies into lightweight packages.

#### 🎓 Related Topics
- Serverless Computing (AWS Lambda, Cloud Functions)
- Virtual Private Clouds (VPC) & Subnets
- Cloud Security Best Practices`;
  }

  // 8. SQL Joins
  if (cleanTerm.includes('sql join') || cleanTerm.includes('sql joins') || cleanTerm.includes('inner join') || cleanTerm.includes('left join') || cleanTerm.includes('right join')) {
    return `### SQL Joins Tutorial 📊

In SQL, a **JOIN** clause is used to combine rows from two or more tables based on a related column between them.

#### ⚙️ The Four Standard SQL Joins
1. **INNER JOIN:** Returns records that have matching values in both tables.
   \`\`\`sql
   SELECT Students.Name, Enrolled.Course
   FROM Students
   INNER JOIN Enrolled ON Students.ID = Enrolled.StudentID;
   \`\`\`
2. **LEFT (OUTER) JOIN:** Returns all records from the left table, and the matched records from the right table. Fill with \`NULL\` if there is no match on the right.
3. **RIGHT (OUTER) JOIN:** Returns all records from the right table, and the matched records from the left table. Fill with \`NULL\` if there is no match on the left.
4. **FULL (OUTER) JOIN:** Returns all records when there is a match in either the left or right table.

#### 📊 Venn Diagrams (ASCII Representation)
\`\`\`
INNER JOIN:   [ Table A ∩ Table B ]  (Intersection Only)
LEFT JOIN:    [ Table A ➔ ]         (All Table A, matching Table B)
RIGHT JOIN:   [ ➔ Table B ]         (All Table B, matching Table A)
FULL JOIN:    [ Table A ∪ Table B ]  (Union of both tables)
\`\`\`

#### ❓ Common Interview Questions
- **Q: What is the difference between LEFT JOIN and INNER JOIN?**
  - *Answer:* INNER JOIN only returns rows where there is a match in *both* tables. LEFT JOIN returns *all* rows from the left table, even if the right table doesn't have a matching row (returning NULL values for the right table columns).
- **Q: What is a Self Join?**
  - *Answer:* A self join is a regular join in which a table is joined with itself, useful for querying hierarchical data.

#### 🎓 Recommended Next Concepts
- Indexing for optimized join performance
- Subqueries vs Joins
- Primary Keys and Foreign Keys`;
  }

  // General Fallback
  return buildGenericAcademicResponse(term);
}

function buildGenericAcademicResponse(term) {
  const capitalized = term.charAt(0).toUpperCase() + term.slice(1);
  return `### Introduction to ${capitalized} 📖

**${capitalized}** is a core concept in this subject area. Here is a comprehensive overview:

#### 🔍 Core Concept Definition
- It represents the foundational logic of this subject matter.
- Designed to solve specific computational or process-related challenges.

#### ⚙️ How it Works & Examples
- Standard workflows involve setting up inputs, applying calculations or states, and yielding outputs.
- In programming contexts, this is often implemented with structures that optimize execution speed, readability, and resource efficiency.

#### 💡 Key Benefits & Real-World Applications
1. **Efficiency:** Reduces resource consumption.
2. **Scalability:** Handles larger datasets and operations.
3. **Application:** Widely used in modern software development, data architecture, and systems engineering.

#### 🎓 Recommended Next Steps
- Research standard design patterns related to ${capitalized}.
- Learn about time/space complexity or performance trade-offs for this topic.
- Practice by implementing a basic version in code or drawing a workflow diagram.`;
}

async function handleLearningQuery(message, context) {
  const term = extractSubjectTerm(message);
  if (!term) return null;

  try {
    // 1. Database Queries
    const matchedCourses = await Course.find({ 
      $or: [
        { title: { $regex: term, $options: 'i' } }, 
        { category: { $regex: term, $options: 'i' } }
      ],
      isPublished: true
    }).limit(3);

    const matchedModules = await Module.find({ 
      $or: [
        { title: { $regex: term, $options: 'i' } }, 
        { description: { $regex: term, $options: 'i' } }
      ],
      isPublished: true
    }).limit(3).populate('courseId', 'title');

    const matchedMaterials = await StudyMaterial.find({ 
      $or: [
        { title: { $regex: term, $options: 'i' } }, 
        { description: { $regex: term, $options: 'i' } },
        { subject: { $regex: term, $options: 'i' } }
      ],
      isActive: true
    }).limit(3).populate('course', 'title');

    let erpSection = '';
    const hasERPResources = matchedCourses.length > 0 || matchedModules.length > 0 || matchedMaterials.length > 0;

    if (hasERPResources) {
      erpSection = `### 📚 Found ERP Learning Resources\n\nI found the following resources on our platform matching **"${term}"**:\n\n`;
      
      if (matchedCourses.length > 0) {
        erpSection += `**Relevant Course(s):**\n`;
        matchedCourses.forEach(c => {
          erpSection += `- **${c.title}** (${c.category}) | Level: *${c.level}* | Instructor: *${c.instructor}*\n`;
        });
        erpSection += `\n`;
      }

      if (matchedModules.length > 0) {
        erpSection += `**Course Syllabus Modules:**\n`;
        matchedModules.forEach(m => {
          const courseTitle = m.courseId?.title ? ` (Course: *${m.courseId.title}*)` : '';
          erpSection += `- **Module: ${m.title}**${courseTitle}\n`;
          if (m.videos && m.videos.length > 0) {
            erpSection += `  - *Videos:* ${m.videos.slice(0, 2).map(v => `"${v.title}"`).join(', ')}\n`;
          }
        });
        erpSection += `\n`;
      }

      if (matchedMaterials.length > 0) {
        erpSection += `**Downloadable Study Materials:**\n`;
        matchedMaterials.forEach(sm => {
          const courseTitle = sm.course?.title ? ` (Course: *${sm.course.title}*)` : '';
          erpSection += `- **[${sm.category}] ${sm.title}**${courseTitle} | File: *${sm.fileType} (${sm.fileSize || 'N/A'})* | [Get Resource](${sm.fileUrl})\n`;
        });
        erpSection += `\n`;
      }
      erpSection += `---\n\n`;
    }

    // 2. Academic Explanation
    const explanation = getAcademicExplanation(term);

    // 3. Recommended Courses (if no matched courses were found, recommend some top courses)
    let recommendSection = '';
    if (matchedCourses.length === 0) {
      const generalRecommendations = await Course.find({ isPublished: true }).limit(2);
      if (generalRecommendations.length > 0) {
        recommendSection = `\n\n### 🎓 Recommended ERP Courses\nBased on your query, you might also be interested in studying:\n`;
        generalRecommendations.forEach(c => {
          recommendSection += `- **${c.title}** (Category: *${c.category}* | Instructor: *${c.instructor}*)\n`;
        });
      }
    }

    return `${erpSection}${explanation}${recommendSection}`;
  } catch (error) {
    console.error('Error in chatbot learning query search:', error);
    // If DB search fails, return explanation directly as fallback
    return getAcademicExplanation(term);
  }
}

export async function generateChatbotResponse(message, context, history = []) {
  const normalizedMessage = message.trim().toLowerCase();
  if (!normalizedMessage) return buildGreeting(context);

  const greetingType = getGreetingType(message);
  if (greetingType === 'greeting') return buildGreeting(context);
  if (greetingType === 'thanks') return buildThanksResponse();
  if (greetingType === 'bye') return buildFarewell(context);

  // Check if it is a learning or academic knowledge query
  if (isLearningQuery(normalizedMessage)) {
    const learningAnswer = await handleLearningQuery(normalizedMessage, context);
    if (learningAnswer) return learningAnswer;
  }

  const courseIndex = extractCourseIndex(normalizedMessage) ?? getContextualCourseIndex(history, context);

  if (matchesIntent(normalizedMessage, ['attendance', 'present', 'absent', 'classes attended'])) {
    return buildAttendanceResponse(context, courseIndex);
  }

  if (matchesIntent(normalizedMessage, ['course', 'courses', 'enrolled', 'subjects', 'subject', 'program'])) {
    return buildCoursesResponse(context);
  }

  if (matchesIntent(normalizedMessage, ['who teaches', 'instructor', 'teacher of the first one', 'teacher of that course'])) {
    return buildCourseDetailResponse(context, courseIndex ?? 0);
  }

  if (matchesIntent(normalizedMessage, ['assignment', 'assignments', 'pending', 'deadline', 'submit', 'homework'])) {
    return buildAssignmentsResponse(context);
  }

  if (matchesIntent(normalizedMessage, ['performance', 'test', 'tests', 'exam schedule', 'exam timetable', 'test schedule', 'upcoming exams', 'when is my exam', 'exam timing'])) {
    // Check if specifically asking for schedule
    if (matchesIntent(normalizedMessage, ['schedule', 'timetable', 'upcoming', 'when is', 'timing'])) {
      const { timetable } = context;
      if (timetable.examSchedule && timetable.examSchedule.length) {
        const examLines = timetable.examSchedule
          .map((item) => `- **${item.title}** (${item.course}) - ${formatDate(item.startTime)} to ${formatDate(item.endTime)}`)
          .join('\n');
        return `### Exam Schedule 📝\n\nHere are your scheduled examinations:\n\n${examLines}`;
      }
    }
    return buildPerformanceResponse(context);
  }

  if (matchesIntent(normalizedMessage, ['progress', 'learning', 'module', 'modules', 'skill', 'skills', 'weak'])) {
    return buildProgressResponse(context);
  }

  if (matchesIntent(normalizedMessage, ['schedule', 'timetable', 'next class', 'class timing', 'upcoming class', 'when is my class'])) {
    return buildScheduleResponse(context);
  }

  if (matchesIntent(normalizedMessage, ['notification', 'notifications', 'announcement', 'updates', 'important', 'notice', 'notices'])) {
    return buildNotificationsResponse(context);
  }

  if (matchesIntent(normalizedMessage, ['profile', 'my details', 'student id', 'who am i', 'my information'])) {
    return buildProfileResponse(context);
  }

  if (matchesIntent(normalizedMessage, ['fee', 'fees', 'payment', 'pending fees'])) {
    return buildFeesResponse(context);
  }

  if (matchesIntent(normalizedMessage, ['library', 'book', 'books', 'issued', 'borrow'])) {
    return buildLibraryResponse(context);
  }

  if (matchesIntent(normalizedMessage, ['certificate', 'certificates', 'certifications', 'credentials'])) {
    return buildCertificatesResponse(context);
  }

  if (matchesIntent(normalizedMessage, ['academic calendar', 'calendar', 'semester events'])) {
    return buildCalendarResponse(context);
  }

  if (matchesIntent(normalizedMessage, ['event', 'events', 'campus activities', 'fest', 'happenings'])) {
    return buildEventsResponse(context);
  }

  if (matchesIntent(normalizedMessage, ['suggest', 'suggestion', 'recommend', 'advice', 'help me improve', 'what should i'])) {
    return buildSuggestionsResponse(context);
  }

  if (matchesIntent(normalizedMessage, ['help', 'what can you do', 'commands'])) {
    return buildHelpResponse();
  }

  return history.length ? buildScopeResponse() : buildFallbackResponse();
}

export { buildGreeting, buildScopeResponse, buildFallbackResponse };

# Family Medicine Board Exam Question Bank

> **Also in this repository:** [`clearwell/`](clearwell/README.md) — a patient-centered health record MVP
> (labs, medicines, tracking and a reframed problem list, driven by FHIR data). It is a separate app with its own
> `package.json`; see its README to run it.

A comprehensive, interactive question bank application designed to help medical students and residents prepare for the Family Medicine Board Examination. Built with React, TypeScript, and Vite.

## Features

### Core Functionality
- **30 High-Quality Questions** covering all major family medicine topics
- **Two Study Modes:**
  - **Study Mode**: Get immediate feedback with explanations after each answer
  - **Timed Exam Mode**: Simulate real exam conditions with a 90-minute timer
- **Topic Filtering**: Select specific topics to focus your studying
- **Progress Tracking**: Visual progress bar shows your advancement through the exam
- **Answer Explanations**: Detailed explanations for each question help reinforce learning
- **Bookmarking**: Mark questions for later review
- **Score Analysis**: Comprehensive results showing performance breakdown
- **Review Features**:
  - Review only incorrect answers
  - Review only bookmarked questions

### Topics Covered
- Cardiovascular Medicine
- Respiratory Medicine
- Endocrinology (Diabetes, Thyroid)
- Infectious Disease
- Musculoskeletal Disorders
- Dermatology
- Gastroenterology
- Women's Health
- Pediatrics
- Mental Health
- Geriatrics
- Preventive Medicine
- Nephrology/Urology
- Hematology
- Ophthalmology/ENT

### Question Difficulty Levels
- Easy
- Medium
- Hard

## Screenshots

### Setup Screen
Select topics and choose your exam mode (Study or Timed).

### Exam Screen
Navigate through questions with clear visual feedback and bookmark important questions.

### Results Screen
View your score, time taken, and access review options for incorrect or bookmarked questions.

## Installation

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn

### Setup Steps

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd family-medicine-exam-app
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```

4. **Open your browser**
   Navigate to `http://localhost:5173` (or the port shown in your terminal)

## Available Scripts

- `npm run dev` - Start development server with hot module replacement
- `npm run build` - Build for production
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint to check code quality

## Project Structure

```
family-medicine-exam-app/
├── src/
│   ├── components/          # React components
│   │   ├── QuestionCard.tsx # Displays questions and options
│   │   ├── Navigation.tsx   # Navigation controls
│   │   ├── ScoreDisplay.tsx # Results and score breakdown
│   │   ├── TopicFilter.tsx  # Topic selection interface
│   │   └── Timer.tsx        # Exam timer component
│   ├── data/
│   │   └── questionBank.ts  # Question database
│   ├── types/
│   │   └── Question.ts      # TypeScript type definitions
│   ├── App.tsx              # Main application component
│   ├── App.css              # Styling
│   └── main.tsx             # Application entry point
├── public/                  # Static assets
├── package.json
└── README.md
```

## How to Use

### Starting an Exam

1. **Select Topics**: Choose which family medicine topics you want to study
   - Use "Select All" or "Deselect All" for quick selection
   - Or manually check/uncheck individual topics

2. **Choose Exam Mode**:
   - **Study Mode**: Best for learning - see explanations immediately after answering
   - **Timed Exam**: Simulates real exam conditions with a 90-minute time limit

3. **Click "Start Exam"** to begin

### During the Exam

- **Select an Answer**: Click on one of the multiple choice options (A, B, C, D)
- **Bookmark Questions**: Click the star icon to bookmark questions for later review
- **Navigate**: Use Previous/Next buttons to move between questions
- **Submit**: Complete the exam by clicking "Submit Answers" on the last question

### Study Mode Features

- Immediate feedback after selecting an answer
- Color-coded results:
  - Green = Correct answer
  - Red = Your incorrect answer
  - Green = The correct answer is also highlighted
- Detailed explanations appear automatically
- Progress at your own pace

### Timed Exam Mode Features

- 90-minute countdown timer
- Timer turns red when less than 5 minutes remain
- Automatic submission when time expires
- No explanations shown until submission

### After Completing the Exam

- View your score percentage and time taken
- See breakdown of correct/incorrect/bookmarked questions
- Get performance feedback
- Options to:
  - Start a new exam
  - Review incorrect answers
  - Review bookmarked questions

## Technologies Used

- **React 18** - UI framework
- **TypeScript** - Type safety and better development experience
- **Vite** - Fast build tool and development server
- **CSS3** - Styling with modern features like flexbox and grid
- **ESLint** - Code quality and consistency

## Customization

### Adding More Questions

Edit `src/data/questionBank.ts` to add more questions:

```typescript
{
  id: 31,
  topic: 'Topic Name',
  question: 'Your question text',
  options: [
    'Option A',
    'Option B',
    'Option C',
    'Option D',
  ],
  correctAnswer: 0, // Index of correct answer (0-3)
  explanation: 'Detailed explanation of the correct answer',
  difficulty: 'medium', // 'easy', 'medium', or 'hard'
}
```

### Changing Timer Duration

Edit `src/App.tsx` and modify the `timeLimit` prop in the Timer component (line 242):

```typescript
<Timer
  startTime={startTime}
  timeLimit={90}  // Change this number (in minutes)
  onTimeUp={handleSubmit}
/>
```

### Customizing Styling

All styles are in `src/App.css`. The app uses a purple gradient theme which can be modified by changing the color values throughout the CSS file.

## Future Enhancements

Potential features for future versions:
- User authentication and progress tracking
- Question randomization
- More detailed performance analytics by topic
- Export results to PDF
- Community-contributed questions
- Spaced repetition algorithm
- Mobile app version
- Offline support

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is available for educational purposes.

## Disclaimer

This question bank is for educational and practice purposes only. It should not be used as the sole resource for board exam preparation. Always refer to official ABFM (American Board of Family Medicine) resources and guidelines for the most accurate and up-to-date information.

## Support

For issues, questions, or suggestions, please open an issue in the GitHub repository.

---

**Good luck with your Family Medicine Board Exam preparation!**

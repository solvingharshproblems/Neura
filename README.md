<h1 align="center">Neura</h1>
<p align="center"><strong>An AI mentor for computer science students</strong></p>
<p align="center">
  <a href="https://neura-cs.vercel.app/">Visit Neura</a> &nbsp; · &nbsp;
  <a href="https://neura-cs.vercel.app/library">Explore the curriculum</a>
</p>

---

Neura brings structured lessons, guided practice, and an AI mentor into one study workspace. Students can follow a syllabus at their own pace, ask questions about the topic in front of them, and check their understanding before moving on.

## The study experience

**Learn at your level.** Choose a topic and generate a lesson at your preferred difficulty. Each topic includes learning objectives, selected readings, and direct links to video lectures.

**Ask a follow-up.** The mentor notebook opens in a separate tab so the lesson stays in view. It keeps track of the current topic and recent questions, so students can work through an idea across several exchanges.

**Check your understanding.** Quick quizzes reveal the correct answer and its explanation. Scored practice papers offer a longer review, and completing the syllabus unlocks the final assessment.

**Pick up where you left off.** The dashboard recommends the next unfinished topic. My Progress shows completed topics across subjects. Students can browse as guests or sign in with email, Google, or GitHub to save progress.

## Curriculum

The core library covers **33 topics across 7 subjects**. Each subject below links directly to its syllabus.

| Subject | A question the course explores |
| --- | --- |
| [Data Structures & Algorithms](https://neura-cs.vercel.app/subjects/dsa) | Why does doubling the size of a sorted array add at most one step to binary search? |
| [Operating Systems](https://neura-cs.vercel.app/subjects/os) | How can two threads updating the same counter lose an update? |
| [Database Management Systems](https://neura-cs.vercel.app/subjects/dbms) | Why can an index speed up reads but slow down writes? |
| [Computer Networks](https://neura-cs.vercel.app/subjects/networks) | What happens between entering a URL and receiving a web page? |
| [Computer Organization & Architecture](https://neura-cs.vercel.app/subjects/coa) | Why can the order of memory access change how fast a program runs? |
| [Object-Oriented Programming](https://neura-cs.vercel.app/subjects/oop) | When is composition a better fit than inheritance? |
| [Software Engineering](https://neura-cs.vercel.app/subjects/software-engineering) | How do you turn a vague requirement into a testable acceptance criterion? |

## Engineering

Neura uses **React and Vite** for the interface and a **Node.js** API for lessons, assessment scoring, and progress tracking. The API sends lesson and mentor requests to **Google Gemini**, keeping the model credentials on the server.

**Supabase Auth** handles Google and GitHub sign-in. Neura manages email accounts and browser sessions. The production application runs on **Vercel** and stores learning records in private **Vercel Blob** storage.

---

Designed and developed by [Harsh Kumar](https://github.com/solvingharshproblems).

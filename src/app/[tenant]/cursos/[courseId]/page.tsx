// src/app/[tenant]/cursos/[courseId]/page.tsx
'use client';

import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  getDoc,
  updateDoc,
  query,
  orderBy,
} from 'firebase/firestore';
import { getFirebaseFirestore } from '@/lib/firebase/client';
import { useAuth } from '@/lib/auth/AuthProvider';
import { addCompletedLesson } from '@/lib/progress/addCompletedLesson';
import LessonQuiz from '@/components/LessonQuiz';
import { videoEmbedUrl } from '@/lib/courses/videoEmbedUrl';
import type { Lesson, Quiz } from '@/lib/models/types';

interface LessonWithModule extends Lesson {
  moduleId: string;
  quiz: Quiz | null;
}

export default function CursoPage({
  params,
}: {
  params: { tenant: string; courseId: string };
}) {
  const { user, claims, loading: authLoading } = useAuth();
  const [lessons, setLessons] = useState<LessonWithModule[]>([]);
  const [lessonsCompleted, setLessonsCompleted] = useState<string[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [quizScores, setQuizScores] = useState<Record<string, number>>({});
  const [minQuizScore, setMinQuizScore] = useState(60);

  const canView =
    claims?.role === 'student' || claims?.role === 'owner' || claims?.role === 'instructor';

  useEffect(() => {
    if (authLoading || !user || !canView || claims?.tenantId !== params.tenant) {
      return;
    }

    async function loadCourseContent() {
      try {
        const db = getFirebaseFirestore();

        const modulesSnap = await getDocs(
          query(
            collection(db, `tenants/${params.tenant}/courses/${params.courseId}/modules`),
            orderBy('order'),
          ),
        );

        const allLessons: LessonWithModule[] = [];
        for (const moduleDoc of modulesSnap.docs) {
          const lessonsSnap = await getDocs(
            query(
              collection(
                db,
                `tenants/${params.tenant}/courses/${params.courseId}/modules/${moduleDoc.id}/lessons`,
              ),
              orderBy('order'),
            ),
          );
          for (const lessonDoc of lessonsSnap.docs) {
            const data = lessonDoc.data();
            const quizDoc = (await getDocs(collection(lessonDoc.ref, 'quizzes'))).docs[0];
            const quiz = quizDoc ? ({ ...quizDoc.data(), id: quizDoc.id } as Quiz) : null;
            allLessons.push({
              id: lessonDoc.id,
              moduleId: moduleDoc.id,
              title: data.title,
              order: data.order,
              videoUrl: data.videoUrl ?? null,
              textContent: data.textContent ?? null,
              attachmentUrls: data.attachmentUrls ?? [],
              quiz: quiz?.questions.length ? quiz : null,
            });
          }
        }
        setLessons(allLessons);
        if (allLessons.length > 0) {
          setSelectedLessonId(allLessons[0].id);
        }

        const courseSnap = await getDoc(
          doc(db, `tenants/${params.tenant}/courses/${params.courseId}`),
        );
        setMinQuizScore(courseSnap.data()?.minQuizScore ?? 60);

        const progressSnap = await getDoc(
          doc(db, `tenants/${params.tenant}/students/${user!.uid}/progress/${params.courseId}`),
        );
        if (progressSnap.exists()) {
          setLessonsCompleted(progressSnap.data().lessonsCompleted ?? []);
          setQuizScores(progressSnap.data().quizScores ?? {});
          setIsEnrolled(true);
        }
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'No se pudo cargar el curso');
      } finally {
        setDataLoading(false);
      }
    }

    loadCourseContent();
  }, [authLoading, user, claims, params.tenant, params.courseId]);

  async function markComplete(lessonId: string) {
    if (!user || !isEnrolled) return;
    const db = getFirebaseFirestore();
    const updated = addCompletedLesson(lessonsCompleted, lessonId);
    setActionError(null);
    try {
      await updateDoc(
        doc(db, `tenants/${params.tenant}/students/${user.uid}/progress/${params.courseId}`),
        { lessonsCompleted: updated },
      );
      setLessonsCompleted(updated);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'No se pudo marcar la lección como completada',
      );
    }
  }

  async function saveQuizScore(quizId: string, score: number) {
    const db = getFirebaseFirestore();
    await updateDoc(
      doc(db, `tenants/${params.tenant}/students/${user!.uid}/progress/${params.courseId}`),
      { [`quizScores.${quizId}`]: score },
    );
    setQuizScores((scores) => ({ ...scores, [quizId]: score }));
  }

  if (authLoading) {
    return (
      <main className="page-app">
        <div className="page-app-content">
          <p>Cargando...</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="page-app">
        <div className="page-app-content">
          <div className="card">
            <p>Tenés que iniciar sesión para ver este curso.</p>
            <a href="/login" className="btn btn-primary" style={{ marginTop: 12 }}>
              Iniciar sesión
            </a>
          </div>
        </div>
      </main>
    );
  }

  if (!canView || claims?.tenantId !== params.tenant) {
    return (
      <main className="page-app">
        <div className="page-app-content">
          <div className="card">
            <p>No tenés acceso a este curso.</p>
          </div>
        </div>
      </main>
    );
  }

  if (dataLoading) {
    return (
      <main className="page-app">
        <div className="page-app-content">
          <p>Cargando contenido del curso...</p>
        </div>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="page-app">
        <div className="page-app-content">
          <div className="card">
            <p className="alert alert-error" role="alert">
              Error al cargar el curso: {loadError}
            </p>
          </div>
        </div>
      </main>
    );
  }

  const selectedLesson = lessons.find((l) => l.id === selectedLessonId) ?? null;

  return (
    <main className="page-app">
      <div className="lesson-layout">
        <aside className="card">
          <ul className="lesson-sidebar-list">
            {lessons.map((lesson) => (
              <li key={lesson.id}>
                <button
                  className={lesson.id === selectedLessonId ? 'active' : ''}
                  onClick={() => setSelectedLessonId(lesson.id)}
                >
                  {lessonsCompleted.includes(lesson.id) ? '✓ ' : ''}
                  {lesson.title}
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <section className="card">
          {selectedLesson && (
            <>
              <h1>{selectedLesson.title}</h1>
              {selectedLesson.videoUrl && (
                videoEmbedUrl(selectedLesson.videoUrl) ? (
                  <iframe
                    key={selectedLesson.id}
                    src={videoEmbedUrl(selectedLesson.videoUrl)!}
                    title={selectedLesson.title}
                    allow="fullscreen; encrypted-media; picture-in-picture"
                    allowFullScreen
                    style={{ width: '100%', aspectRatio: '16 / 9', border: 0 }}
                  />
                ) : (
                  <video src={selectedLesson.videoUrl} controls style={{ width: '100%' }} />
                )
              )}
              {selectedLesson.textContent && <p>{selectedLesson.textContent}</p>}
              {selectedLesson.quiz && (
                <LessonQuiz
                  key={selectedLesson.quiz.id}
                  quiz={selectedLesson.quiz}
                  savedScore={quizScores[selectedLesson.quiz.id]}
                  minScore={minQuizScore}
                  canSubmit={isEnrolled}
                  onSubmit={(score) => saveQuizScore(selectedLesson.quiz!.id, score)}
                />
              )}
              {isEnrolled ? (
                <>
                  <button className="btn btn-primary" onClick={() => markComplete(selectedLesson.id)}>
                    Marcar como completada
                  </button>
                  {actionError && (
                    <p className="alert alert-error" role="alert">
                      {actionError}
                    </p>
                  )}
                </>
              ) : (
                <p>No estás inscripto en este curso.</p>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}

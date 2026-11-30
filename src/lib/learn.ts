import lessonsJson from '../data/lessons.json'
import type { Lesson } from '../types'

export const lessons = lessonsJson as Lesson[]

/** A lesson counts as learned with at least two thirds of the questions right. */
export const passMark = (questions: number): number => Math.ceil((questions * 2) / 3)
export const isPassed = (correct: number, questions: number): boolean => correct >= passMark(questions)

/** The first lesson not yet learned, or undefined when everything is done. */
export const nextLesson = (learned: readonly string[], after?: string): Lesson | undefined => {
  const start = after ? lessons.findIndex((l) => l.id === after) + 1 : 0
  return [...lessons.slice(start), ...lessons.slice(0, start)].find((l) => !learned.includes(l.id))
}
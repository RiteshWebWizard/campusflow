"""Seed the starter question bank exactly once."""

import logging

from sqlalchemy.orm import Session

from . import models
from .data.questions import QUESTION_BANK

logger = logging.getLogger("campusflow.seed")


def seed_questions(db: Session) -> int:
    """Insert the starter question bank if the table is empty.

    Returns the number of questions inserted.
    """
    if db.query(models.Question).count() > 0:
        return 0

    db.add_all(
        [
            models.Question(
                category=category,
                difficulty=difficulty,
                prompt=prompt,
                answer_hint=hint,
            )
            for category, difficulty, prompt, hint in QUESTION_BANK
        ]
    )
    db.commit()
    logger.info("Seeded %s interview questions", len(QUESTION_BANK))
    return len(QUESTION_BANK)

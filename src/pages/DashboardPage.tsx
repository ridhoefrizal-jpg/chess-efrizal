import { useState } from 'react';
import { HistoryPage } from './HistoryPage';
import { ReviewPage } from './ReviewPage';

export function DashboardPage() {
  const [reviewId, setReviewId] = useState<string | null>(null);

  if (reviewId) {
    return <ReviewPage id={reviewId} onBack={() => setReviewId(null)} />;
  }
  return <HistoryPage onReview={(id: string) => setReviewId(id)} />;
}

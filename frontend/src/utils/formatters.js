export function formatProjectBriefText(title, brief) {
  const formatList = (items) =>
    (items && items.length ? items : ['To be confirmed'])
      .map((item) => `- ${item}`)
      .join('\n');

  return [
    `# Project Brief: ${title}`,
    '',
    '## Project Overview',
    brief.project_overview || 'To be confirmed',
    '',
    '## Confirmed Scope',
    formatList(brief.confirmed_scope),
    '',
    '## Features',
    formatList(brief.features),
    '',
    '## Deliverables',
    formatList(brief.deliverables),
    '',
    `## Timeline\n${brief.timeline || 'To be confirmed'}`,
    '',
    `## Budget\n${brief.budget || 'To be confirmed'}`,
    '',
    '## Responsibilities',
    formatList(brief.responsibilities),
    '',
    '## Technical Constraints',
    formatList(brief.technical_constraints),
    '',
    '## Acceptance Criteria',
    formatList(brief.acceptance_criteria),
  ].join('\n');
}

export function formatDeliverablesText(title, deliverables) {
  if (!deliverables || deliverables.length === 0) {
    return `Deliverables Checklist — ${title}\n\nNo confirmed deliverables verified yet. Clarify open scope questions first.`;
  }
  const lines = deliverables.map(
    (d) => `- [${d.completed ? 'x' : ' '}] ${d.title}${d.notes ? ` (Note: ${d.notes})` : ''}`
  );
  return [`# Confirmed Deliverables Checklist — ${title}`, '', ...lines].join('\n');
}

export function formatClarificationQuestionsText(title, questions) {
  if (!questions || questions.length === 0) {
    return `Client Clarification Questions — ${title}\n\nNo open clarification questions.`;
  }
  const groups = ['CRITICAL', 'HIGH', 'MEDIUM'];
  const sections = [`# Client Clarification Questions — ${title}`, ''];
  for (const level of groups) {
    const items = questions.filter((q) => q.priority === level);
    if (items.length === 0) continue;
    sections.push(`## ${level}`);
    items.forEach((q, idx) => {
      sections.push(`${idx + 1}. ${q.question}`);
      if (q.linked_gap) sections.push(`   - Gap: ${q.linked_gap}`);
    });
    sections.push('');
  }
  return sections.join('\n').trim();
}

export function formatPoliteClientReply(title, brief, questions) {
  const confirmedItems = (brief.deliverables || []).filter(
    (d) => d && d.toLowerCase() !== 'to be confirmed'
  );
  const topQuestions = (questions || []).filter((q) => !q.resolved);

  const lines = [
    `Hi there,`,
    '',
    `Thanks for sharing the details for ${title}. Here is what I have confirmed from your message so far:`,
  ];

  if (confirmedItems.length > 0) {
    confirmedItems.forEach((item) => lines.push(`- ${item}`));
  } else {
    lines.push(`- ${brief.project_overview}`);
  }

  if (topQuestions.length > 0) {
    lines.push('');
    lines.push(
      'Before I send an accurate timeline and quote, could you please clarify a few quick points?'
    );
    topQuestions.forEach((q, idx) => {
      lines.push(`${idx + 1}. [${q.priority}] ${q.question}`);
    });
  }

  lines.push('');
  lines.push('Once those are confirmed, I will share a final scope and schedule. Best regards!');
  return lines.join('\n');
}

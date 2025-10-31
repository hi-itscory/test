import React from 'react';

interface TopicFilterProps {
  topics: string[];
  selectedTopics: string[];
  onToggleTopic: (topic: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
}

export const TopicFilter: React.FC<TopicFilterProps> = ({
  topics,
  selectedTopics,
  onToggleTopic,
  onSelectAll,
  onDeselectAll,
}) => {
  return (
    <div className="topic-filter">
      <h3>Select Topics</h3>

      <div className="filter-actions">
        <button onClick={onSelectAll} className="filter-action-btn">
          Select All
        </button>
        <button onClick={onDeselectAll} className="filter-action-btn">
          Deselect All
        </button>
      </div>

      <div className="topic-list">
        {topics.map(topic => (
          <label key={topic} className="topic-checkbox">
            <input
              type="checkbox"
              checked={selectedTopics.includes(topic)}
              onChange={() => onToggleTopic(topic)}
            />
            <span>{topic}</span>
          </label>
        ))}
      </div>

      <div className="selected-count">
        {selectedTopics.length} of {topics.length} topics selected
      </div>
    </div>
  );
};

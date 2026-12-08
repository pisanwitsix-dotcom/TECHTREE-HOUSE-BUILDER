import React from 'react';
import {
  Brain,
  ListOrdered,
  Compass,
  Cpu,
  Lightbulb,
  Database,
  Monitor,
  GitBranch,
  Code2,
  Repeat,
  Bug,
  ShieldCheck,
} from 'lucide-react';
import { QuestionIconType } from '../types/quiz';

interface QuestionIconProps {
  type: QuestionIconType;
  className?: string;
}

export const QuestionIcon: React.FC<QuestionIconProps> = ({ type, className = 'w-6 h-6' }) => {
  switch (type) {
    case 'logic':
      return <Brain className={className} />;
    case 'sequence':
      return <ListOrdered className={className} />;
    case 'path':
      return <Compass className={className} />;
    case 'algorithm':
      return <Cpu className={className} />;
    case 'problem':
      return <Lightbulb className={className} />;
    case 'data':
      return <Database className={className} />;
    case 'computer':
      return <Monitor className={className} />;
    case 'flowchart':
      return <GitBranch className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'loop':
      return <Repeat className={className} />;
    case 'debug':
      return <Bug className={className} />;
    case 'security':
      return <ShieldCheck className={className} />;
    default:
      return <Code2 className={className} />;
  }
};

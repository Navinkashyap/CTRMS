import React from 'react';
import { Languages as LanguageIcon } from 'lucide-react';
import LanguageMaster from '../components/LanguageMaster';
import { getLanguages, createLanguage, updateLanguage, deleteLanguage } from '../lib/languageApi';

const api = { list: getLanguages, create: createLanguage, update: updateLanguage, remove: deleteLanguage };
const labels = {
  title: 'Language List',
  tagline: 'Linguistic Diversity & Communication',
  singular: 'Language',
  plural: 'Languages',
  placeholder: 'e.g. French',
  modalHint: 'Register global communication units.',
  Icon: LanguageIcon,
};

export default function Languages() {
  return <LanguageMaster api={api} labels={labels} showIso639_1={false} />;
}

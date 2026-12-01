import React from 'react';
import { Mic } from 'lucide-react';
import LanguageMaster from '../components/LanguageMaster';
import { getMotherTongues, createMotherTongue, updateMotherTongue, deleteMotherTongue } from '../lib/motherTongueApi';

// Same list, same Add / Edit form (name, ISO and locale codes, status) as the
// Language master — the two are kept in sync by the API.
const api = { list: getMotherTongues, create: createMotherTongue, update: updateMotherTongue, remove: deleteMotherTongue };
const labels = {
  title: 'Mother Tongue List',
  tagline: 'Native Language Records',
  singular: 'Mother Tongue',
  plural: 'Mother Tongues',
  placeholder: 'e.g. Hindi',
  modalHint: 'Register native languages spoken by vendors.',
  Icon: Mic,
};

export default function MotherTongue() {
  return <LanguageMaster api={api} labels={labels} />;
}

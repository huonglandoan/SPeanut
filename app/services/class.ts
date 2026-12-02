import { fetchClasses } from './class/fetch';
import { addExtraSession, createClass, deleteClass } from './class/mutations';
import {
  cancelScheduledStop,
  reopenClassFromDate,
  stopClassFromDate,
  updateClassAllInOne,
} from './class/update';

export * from './class/types';

export const ClassService = {
  fetchClasses,
  createClass,
  updateClassAllInOne,
  stopClassFromDate,
  reopenClassFromDate,
  cancelScheduledStop,
  addExtraSession,
  deleteClass,
};

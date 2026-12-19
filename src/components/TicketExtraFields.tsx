"use client";

import { useState, type ChangeEvent } from "react";
import type { TicketType } from "@/config/tickets";
import styles from "./tickets.module.css";

const maxFileBytes = 5 * 1024 * 1024;

/** Student ID upload and the other attendees on a group ticket. Rendered only when ENABLE_EXTENDED_FIELDS is on: nothing here is sent yet. */
export function TicketExtraFields({ ticket }: { ticket: TicketType }) {
  const [chosen, setChosen] = useState<File>();

  function chooseFile({ currentTarget: input }: ChangeEvent<HTMLInputElement>) {
    const file = input.files?.[0];
    const problem = !file ? "Choose your student ID."
      : !["image/png", "image/jpeg", "application/pdf"].includes(file.type) ? "Upload a PNG, JPEG or PDF file."
        : file.size > maxFileBytes ? "Choose a file smaller than 5 MB." : "";
    input.setCustomValidity(problem);
    setChosen(problem ? undefined : file);
  }

  const guests = Array.from({ length: ticket.attendeesPerTicket - 1 }, (_, index) => index + 2);
  return (
    <>
      {guests.map(number => (
        <fieldset key={number} className={styles.guest}>
          <legend className="label">Attendee {number}</legend>
          <div className={styles.fieldGrid}>
            {([["name", "Full name", "text", 120], ["email", "Email address", "email", 254]] as const).map(([field, label, type, maxLength]) => {
              const id = `id_attendee_${number}_${field}`;
              return (
                <div key={field} className={styles.field}>
                  <label htmlFor={id} className={`label ${styles.fieldLabel}`}>
                    <span>{label} <span className={styles.requiredMark} aria-hidden="true">*</span></span>
                  </label>
                  <input id={id} name={`attendee_${number}_${field}`} type={type} maxLength={maxLength} required
                    autoComplete="off" className={styles.input} data-error={`${id}_error`} />
                  <p id={`${id}_error`} className={styles.errorMsg}>
                    <span role="img" aria-label="Error">!</span> {field === "name" ? "Enter this attendee's full name." : "Enter a valid email address."}
                  </p>
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}

      {ticket.requiresStudentId && (
        <div className={styles.field}>
          <label htmlFor="id_student_id" className={`label ${styles.fieldLabel}`}>
            <span>Student ID <span className={styles.requiredMark} aria-hidden="true">*</span></span>
          </label>
          <span id="hint_student_id" className={styles.fieldHint}>PNG, JPEG or PDF, up to 5 MB</span>
          <div className={styles.uploadWrap}>
            <input id="id_student_id" name="student_id" type="file" accept="image/png,image/jpeg,application/pdf" required
              className={styles.srOnly} aria-describedby="hint_student_id" data-error="err_student_id" onChange={chooseFile} />
            <label htmlFor="id_student_id" className={styles.uploadSurface}>
              <span className={styles.uploadMeta}>
                <span className={`label ${styles.uploadName}`}>{chosen?.name ?? "Choose your student ID"}</span>
                <span className={`label ${styles.uploadHint}`}>
                  {chosen ? `${(chosen.size / 1024).toFixed(0)} KB · Click to replace` : "Click or press Space / Enter to select a file"}
                </span>
              </span>
            </label>
          </div>
          <p id="err_student_id" className={styles.errorMsg}>
            <span role="img" aria-label="Error">!</span> Upload a PNG, JPEG or PDF smaller than 5 MB.
          </p>
        </div>
      )}
    </>
  );
}

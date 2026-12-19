import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  TemplateRef,
  ViewChild,
  inject
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-confirm-modal',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <ng-template #dialogTemplate>
      <h2 mat-dialog-title class="dialog-title">
        <mat-icon color="warn" aria-hidden="true">warning_amber</mat-icon>
        <span>{{ title }}</span>
      </h2>
      <mat-dialog-content>
        <p class="dialog-message">{{ message }}</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" (click)="onCancel()">Cancel</button>
        <button mat-flat-button color="warn" type="button" (click)="onConfirm()">
          {{ confirmLabel }}
        </button>
      </mat-dialog-actions>
    </ng-template>
  `,
  styles: [
    `
      .dialog-title {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin: 0;
        font-size: 1.1rem;
        font-weight: 700;
      }
      .dialog-message {
        margin: 0;
        color: var(--text-secondary);
        font-size: 0.92rem;
      }
    `
  ]
})
export class ConfirmModalComponent implements OnChanges, OnDestroy {
  private readonly dialog = inject(MatDialog);

  @ViewChild('dialogTemplate') dialogTemplate?: TemplateRef<unknown>;

  @Input() open = false;
  @Input() title = 'Confirm Action';
  @Input() message = 'Are you sure you want to continue?';
  @Input() confirmLabel = 'Delete';
  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  private dialogRef: MatDialogRef<unknown> | null = null;
  private closingByAction = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open']) return;
    if (this.open) {
      queueMicrotask(() => this.openDialog());
    } else {
      this.closeDialogSilently();
    }
  }

  ngOnDestroy(): void {
    this.closeDialogSilently();
  }

  onConfirm(): void {
    this.closingByAction = true;
    this.dialogRef?.close(true);
    this.dialogRef = null;
    this.confirmed.emit();
  }

  onCancel(): void {
    this.closingByAction = true;
    this.dialogRef?.close(false);
    this.dialogRef = null;
    this.cancelled.emit();
  }

  private openDialog(): void {
    if (!this.open || this.dialogRef || !this.dialogTemplate) return;
    this.closingByAction = false;
    this.dialogRef = this.dialog.open(this.dialogTemplate, {
      width: '400px',
      maxWidth: '92vw',
      autoFocus: 'first-tabbable'
    });
    this.dialogRef.afterClosed().subscribe(() => {
      const wasAction = this.closingByAction;
      this.closingByAction = false;
      this.dialogRef = null;
      if (!wasAction && this.open) {
        this.cancelled.emit();
      }
    });
  }

  private closeDialogSilently(): void {
    if (!this.dialogRef) return;
    this.closingByAction = true;
    this.dialogRef.close();
    this.dialogRef = null;
  }
}

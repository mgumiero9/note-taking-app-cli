
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import { supabase } from './lib/supabase.js';
import { summarizeNote } from './lib/gemini.js';

// Helper to clear screen but keep header
function clearScreen() {
    console.clear();
    console.log(chalk.cyan.bold('========================================'));
    console.log(chalk.cyan.bold('      NOTE TAKING AI CLI APP      '));
    console.log(chalk.cyan.bold('========================================'));
    console.log('');
}

async function main() {
    clearScreen();

    while (true) {
        const { action } = await inquirer.prompt([
            {
                type: 'list',
                name: 'action',
                message: 'What would you like to do?',
                choices: [
                    { name: '📋 List Notes', value: 'list' },
                    { name: '➕ Create Note', value: 'create' },
                    { name: '🔍 Search Notes', value: 'search' },
                    { name: '❌ Exit', value: 'exit' }
                ]
            }
        ]);

        try {
            switch (action) {
                case 'list':
                    await listNotes();
                    break;
                case 'create':
                    await createNote();
                    break;
                case 'search':
                    await searchNotes();
                    break;
                case 'exit':
                    console.log(chalk.green('Goodbye! 👋'));
                    process.exit(0);
            }
        } catch (error) {
            console.error(chalk.red('An error occurred:', error.message));
            await waitForKey();
        }

        clearScreen();
    }
}

async function waitForKey() {
    await inquirer.prompt([{ type: 'input', name: 'continue', message: 'Press Enter to continue...' }]);
}

async function listNotes() {
    const spinner = ora('Fetching notes...').start();
    const { data: notes, error } = await supabase
        .from('notes')
        .select('*')
        .order('updated_at', { ascending: false });

    spinner.stop();

    if (error) {
        console.error(chalk.red('Error fetching notes:', error.message));
        return;
    }

    if (!notes || notes.length === 0) {
        console.log(chalk.yellow('No notes found. Create one!'));
        await waitForKey();
        return;
    }

    const choices = notes.map(note => ({
        name: `${note.title || 'Untitled'} (${new Date(note.updated_at).toLocaleDateString()})`,
        value: note
    }));
    choices.push(new inquirer.Separator());
    choices.push({ name: '⬅️ Back', value: 'back' });

    const { selectedNote } = await inquirer.prompt([
        {
            type: 'list',
            name: 'selectedNote',
            message: 'Select a note to view/edit:',
            choices: choices,
            pageSize: 10
        }
    ]);

    if (selectedNote === 'back') return;

    await viewNote(selectedNote);
}

async function viewNote(initialNote) {
    let note = initialNote;
    while (true) {
        clearScreen();
        console.log(chalk.yellow.bold('Title:'), note.title);
        console.log(chalk.gray('Last Updated:'), new Date(note.updated_at).toLocaleString());
        console.log(chalk.gray('ID:'), note.id);
        console.log(chalk.cyan.bold('----------------------------------------'));
        console.log(chalk.white(note.content || '(No content)'));
        console.log(chalk.cyan.bold('----------------------------------------'));
        console.log('');

        const { action } = await inquirer.prompt([
            {
                type: 'list',
                name: 'action',
                message: 'Note Options:',
                choices: [
                    { name: '✏️ Edit', value: 'edit' },
                    { name: '✨ AI Summarize', value: 'summarize' },
                    { name: '🗑️ Delete', value: 'delete' },
                    { name: '⬅️ Back', value: 'back' }
                ]
            }
        ]);

        if (action === 'back') break;

        if (action === 'edit') {
            const updated = await editNote(note);
            if (updated) note = updated;
        } else if (action === 'summarize') {
            await showSummary(note);
        } else if (action === 'delete') {
            const deleted = await deleteNote(note);
            if (deleted) break; // Exit view loop if deleted
        }
    }
}

async function createNote() {
    const { title, content } = await inquirer.prompt([
        {
            type: 'input',
            name: 'title',
            message: 'Enter note title:',
            default: 'Untitled Note'
        },
        {
            type: 'editor',
            name: 'content',
            message: 'Enter note content:'
        }
    ]);

    const spinner = ora('Saving note...').start();
    const { error } = await supabase
        .from('notes')
        .insert([{ title, content }]);

    spinner.stop();

    if (error) {
        console.error(chalk.red('Error creating note:', error.message));
    } else {
        console.log(chalk.green('Note created successfully!'));
    }
    await waitForKey();
}

async function editNote(note) {
    const { title, content } = await inquirer.prompt([
        {
            type: 'input',
            name: 'title',
            message: 'Edit title:',
            default: note.title
        },
        {
            type: 'editor',
            name: 'content',
            message: 'Edit content:',
            default: note.content
        }
    ]);

    const spinner = ora('Updating note...').start();
    const { data, error } = await supabase
        .from('notes')
        .update({ title, content, updated_at: new Date() })
        .eq('id', note.id)
        .select()
        .single();

    spinner.stop();

    if (error) {
        console.error(chalk.red('Error updating note:', error.message));
        await waitForKey();
        return null;
    } else {
        console.log(chalk.green('Note updated successfully!'));
        await waitForKey();
        return data;
    }
}

async function deleteNote(note) {
    const { confirm } = await inquirer.prompt([
        {
            type: 'confirm',
            name: 'confirm',
            message: 'Are you sure you want to delete this note?',
            default: false
        }
    ]);

    if (!confirm) return false;

    const spinner = ora('Deleting note...').start();
    const { error } = await supabase
        .from('notes')
        .delete()
        .eq('id', note.id);

    spinner.stop();

    if (error) {
        console.error(chalk.red('Error deleting note:', error.message));
        await waitForKey();
        return false;
    } else {
        console.log(chalk.green('Note deleted successfully!'));
        await waitForKey();
        return true;
    }
}

async function showSummary(note) {
    const spinner = ora('Generating AI Summary...').start();
    try {
        const summary = await summarizeNote(note.content);
        spinner.stop();

        console.log('');
        console.log(chalk.magenta.bold('✨ Executive Summary:'));
        console.log(chalk.white(summary.executiveSummary));
        console.log('');
        console.log(chalk.magenta.bold('🔑 Key Takeaways:'));
        summary.keyTakeaways.forEach(point => {
            console.log(chalk.white(`• ${point}`));
        });
        console.log('');
    } catch (error) {
        spinner.stop();
        console.error(chalk.red('Error generating summary:', error.message));
    }
    await waitForKey();
}

async function searchNotes() {
    const { query } = await inquirer.prompt([
        {
            type: 'input',
            name: 'query',
            message: 'Search query:'
        }
    ]);

    const spinner = ora('Searching...').start();
    // Supabase search is not full-text unless configured. 
    // We'll mimic the React app's local filtering or use ilike if simpler.
    // The React app filters locally: "notes.filter(n => ...)"
    // But here we might want to fetch all and filter or use database filtering.
    // Let's use database filtering for better practice, though simple ilike is limited.
    // But since the React app fetches ALL notes first, let's do the same for simplicity and consistency.

    const { data: notes, error } = await supabase
        .from('notes')
        .select('*')
        .order('updated_at', { ascending: false });

    spinner.stop();

    if (error) {
        console.error(chalk.red('Error searching notes:', error.message));
        return;
    }

    const filtered = notes.filter(n =>
        (n.title || '').toLowerCase().includes(query.toLowerCase()) ||
        (n.content || '').toLowerCase().includes(query.toLowerCase())
    );

    if (filtered.length === 0) {
        console.log(chalk.yellow('No matching notes found.'));
        await waitForKey();
        return;
    }

    const choices = filtered.map(note => ({
        name: `${note.title || 'Untitled'} (${new Date(note.updated_at).toLocaleDateString()})`,
        value: note
    }));
    choices.push(new inquirer.Separator());
    choices.push({ name: '⬅️ Back', value: 'back' });

    const { selectedNote } = await inquirer.prompt([
        {
            type: 'list',
            name: 'selectedNote',
            message: `Found ${filtered.length} notes. Select one:`,
            choices: choices
        }
    ]);

    if (selectedNote === 'back') return;
    await viewNote(selectedNote);
}

// Start the app
main();

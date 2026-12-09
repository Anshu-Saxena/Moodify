-- Require users to opt in again after the AI provider changes.
update public.profiles
set ai_analysis_enabled = false
where ai_analysis_enabled = true;

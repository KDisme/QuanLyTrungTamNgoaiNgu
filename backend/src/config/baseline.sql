-- DDL only, db0709.sql @90729b3. Empty local volumes only.
BEGIN;
SET LOCAL check_function_bodies = false;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;
CREATE FUNCTION public.generate_bill_number() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_year INTEGER := EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER;
  v_count BIGINT;
BEGIN
  INSERT INTO public.document_counters (tenant_id, document_type, counter_year, counter_month, current_value)
  VALUES (NEW.tenant_id, 'fee_bill', v_year, 0, 1)
  ON CONFLICT (tenant_id, document_type, counter_year, counter_month)
  DO UPDATE SET current_value = public.document_counters.current_value + 1
  RETURNING current_value INTO v_count;

  NEW.bill_number := '#BL-' || v_year::TEXT || '-' || LPAD(v_count::TEXT, 6, '0');
  IF NEW.paid_date IS NULL THEN
    NEW.paid_date := CURRENT_DATE;
  END IF;
  RETURN NEW;
END;
$$;
CREATE FUNCTION public.generate_collection_code(p_tenant_id integer) RETURNS character varying
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_year INTEGER := EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER;
  v_month INTEGER := EXTRACT(MONTH FROM CURRENT_DATE)::INTEGER;
  v_count BIGINT;
  v_code VARCHAR;
BEGIN
  INSERT INTO public.document_counters (tenant_id, document_type, counter_year, counter_month, current_value)
  VALUES (p_tenant_id, 'fee_collection', v_year, v_month, 1)
  ON CONFLICT (tenant_id, document_type, counter_year, counter_month)
  DO UPDATE SET current_value = public.document_counters.current_value + 1
  RETURNING current_value INTO v_count;

  v_code := 'HP-' || v_year::TEXT
    || LPAD(v_month::TEXT, 2, '0')
    || LPAD(v_count::TEXT, 4, '0');
  RETURN v_code;
END;
$$;
CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;
CREATE TABLE public.activity_logs (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    actor_id integer,
    actor_name character varying(255),
    actor_role character varying(30),
    action_type character varying(30) NOT NULL,
    entity_type character varying(50) NOT NULL,
    entity_id integer,
    entity_name character varying(255),
    description text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.activity_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.activity_logs_id_seq OWNED BY public.activity_logs.id;
CREATE TABLE public.attendance (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    schedule_id integer NOT NULL,
    student_id integer NOT NULL,
    status character varying(20) DEFAULT 'present'::character varying NOT NULL,
    note text,
    recorded_by integer,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT attendance_status_check CHECK (((status)::text = ANY (ARRAY[('present'::character varying)::text, ('absent'::character varying)::text, ('late'::character varying)::text, ('excused'::character varying)::text])))
);
CREATE SEQUENCE public.attendance_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.attendance_id_seq OWNED BY public.attendance.id;
CREATE TABLE public.branches (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    name character varying(255) NOT NULL,
    code character varying(20),
    address text,
    phone character varying(20),
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT branches_status_check CHECK (((status)::text = ANY (ARRAY[('active'::character varying)::text, ('inactive'::character varying)::text, ('maintenance'::character varying)::text])))
);
CREATE SEQUENCE public.branches_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.branches_id_seq OWNED BY public.branches.id;
CREATE TABLE public.class_students (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    class_id integer NOT NULL,
    student_id integer NOT NULL,
    joined_at date DEFAULT CURRENT_DATE NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    CONSTRAINT class_students_status_check CHECK (((status)::text = ANY (ARRAY[('active'::character varying)::text, ('dropped'::character varying)::text, ('completed'::character varying)::text])))
);
CREATE SEQUENCE public.class_students_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.class_students_id_seq OWNED BY public.class_students.id;
CREATE TABLE public.class_teachers (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    class_id integer NOT NULL,
    teacher_id integer NOT NULL,
    is_primary boolean DEFAULT true NOT NULL,
    assigned_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.class_teachers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.class_teachers_id_seq OWNED BY public.class_teachers.id;
CREATE TABLE public.class_weekly_schedules (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    class_id integer NOT NULL,
    weekday integer NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    room_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT class_weekly_schedules_time_check CHECK ((end_time > start_time)),
    CONSTRAINT class_weekly_schedules_weekday_check CHECK (((weekday >= 0) AND (weekday <= 6)))
);
CREATE SEQUENCE public.class_weekly_schedules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.class_weekly_schedules_id_seq OWNED BY public.class_weekly_schedules.id;
CREATE TABLE public.classes (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    branch_id integer NOT NULL,
    name character varying(255) NOT NULL,
    code character varying(20),
    class_type character varying(20) DEFAULT 'fixed'::character varying NOT NULL,
    max_students integer DEFAULT 20,
    expected_fee numeric(12,2) DEFAULT 0,
    start_date date,
    end_date date,
    expected_sessions integer,
    status character varying(20) DEFAULT 'upcoming'::character varying NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT classes_class_type_check CHECK (((class_type)::text = ANY (ARRAY[('fixed'::character varying)::text, ('open'::character varying)::text]))),
    CONSTRAINT classes_date_range_check CHECK (((start_date IS NULL) OR (end_date IS NULL) OR (end_date >= start_date))),
    CONSTRAINT classes_expected_fee_check CHECK (((expected_fee IS NULL) OR (expected_fee >= (0)::numeric))),
    CONSTRAINT classes_expected_sessions_check CHECK (((expected_sessions IS NULL) OR (expected_sessions > 0))),
    CONSTRAINT classes_max_students_check CHECK (((max_students IS NULL) OR (max_students > 0))),
    CONSTRAINT classes_status_check CHECK (((status)::text = ANY ((ARRAY['upcoming'::character varying, 'active'::character varying, 'completed'::character varying, 'cancelled'::character varying, 'inactive'::character varying])::text[])))
);
CREATE SEQUENCE public.classes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.classes_id_seq OWNED BY public.classes.id;
CREATE TABLE public.document_counters (
    tenant_id integer NOT NULL,
    document_type character varying(40) NOT NULL,
    counter_year integer NOT NULL,
    counter_month integer DEFAULT 0 NOT NULL,
    current_value bigint DEFAULT 0 NOT NULL,
    CONSTRAINT document_counters_month_check CHECK (((counter_month >= 0) AND (counter_month <= 12))),
    CONSTRAINT document_counters_value_check CHECK ((current_value >= 0))
);
CREATE TABLE public.exam_answer_gradings (
    id bigint NOT NULL,
    tenant_id integer NOT NULL,
    grading_run_id bigint NOT NULL,
    answer_id integer NOT NULL,
    question_id integer NOT NULL,
    skill character varying(20) NOT NULL,
    part character varying(100),
    source character varying(20) DEFAULT 'ai'::character varying NOT NULL,
    score numeric(5,2) DEFAULT 0 NOT NULL,
    criteria_scores jsonb DEFAULT '[]'::jsonb NOT NULL,
    feedback text,
    transcript text,
    analysis_metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    raw_response jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT exam_answer_gradings_score_check CHECK (((score >= (0)::numeric) AND (score <= (10)::numeric))),
    CONSTRAINT exam_answer_gradings_source_check CHECK (((source)::text = ANY ((ARRAY['ai'::character varying, 'teacher'::character varying, 'admin'::character varying])::text[])))
);
CREATE SEQUENCE public.exam_answer_gradings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.exam_answer_gradings_id_seq OWNED BY public.exam_answer_gradings.id;
CREATE TABLE public.exam_grading_runs (
    id bigint NOT NULL,
    tenant_id integer NOT NULL,
    mock_exam_student_id integer NOT NULL,
    attempt_id integer NOT NULL,
    supersedes_run_id bigint,
    trigger_type character varying(20) DEFAULT 'automatic'::character varying NOT NULL,
    status character varying(30) DEFAULT 'queued'::character varying NOT NULL,
    provider character varying(40) DEFAULT 'gemini'::character varying NOT NULL,
    grading_model character varying(100),
    transcription_model character varying(100),
    prompt_version character varying(40) NOT NULL,
    rubric_snapshot jsonb DEFAULT '{}'::jsonb NOT NULL,
    ai_result jsonb DEFAULT '{}'::jsonb NOT NULL,
    reviewed_result jsonb DEFAULT '{}'::jsonb NOT NULL,
    error_message text,
    requested_by integer,
    reviewed_by integer,
    reviewed_at timestamp with time zone,
    published_by integer,
    published_at timestamp with time zone,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT exam_grading_runs_status_check CHECK (((status)::text = ANY ((ARRAY['queued'::character varying, 'processing'::character varying, 'ai_graded'::character varying, 'reviewed'::character varying, 'published'::character varying, 'failed'::character varying])::text[]))),
    CONSTRAINT exam_grading_runs_trigger_check CHECK (((trigger_type)::text = ANY ((ARRAY['automatic'::character varying, 'retry'::character varying, 'manual'::character varying])::text[])))
);
CREATE SEQUENCE public.exam_grading_runs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.exam_grading_runs_id_seq OWNED BY public.exam_grading_runs.id;
CREATE TABLE public.exam_question_groups (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    format_code character varying(50) NOT NULL,
    exam_type character varying(50) NOT NULL,
    skill character varying(50),
    part character varying(100),
    title character varying(255),
    group_key character varying(255) NOT NULL,
    content text,
    passages jsonb DEFAULT '[]'::jsonb NOT NULL,
    media jsonb DEFAULT '{}'::jsonb NOT NULL,
    display_config jsonb DEFAULT '{}'::jsonb NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    order_number integer,
    created_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.exam_question_groups_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.exam_question_groups_id_seq OWNED BY public.exam_question_groups.id;
CREATE TABLE public.exam_question_options (
    id integer NOT NULL,
    question_id integer NOT NULL,
    option_label character varying(10) NOT NULL,
    option_text text NOT NULL,
    is_correct boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.exam_question_options_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.exam_question_options_id_seq OWNED BY public.exam_question_options.id;
CREATE TABLE public.exam_questions (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    exam_type character varying(50) NOT NULL,
    format_code character varying(50) NOT NULL,
    skill character varying(50) NOT NULL,
    part character varying(100) NOT NULL,
    question_type character varying(50) DEFAULT 'single_choice'::character varying NOT NULL,
    group_key character varying(255),
    sequence_no integer,
    question_group text,
    question_text text,
    image_url text,
    audio_url text,
    media jsonb DEFAULT '{}'::jsonb NOT NULL,
    display_config jsonb DEFAULT '{}'::jsonb NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    prep_seconds integer,
    response_seconds integer,
    section_seconds integer,
    min_words integer,
    max_words integer,
    difficulty character varying(20) DEFAULT 'medium'::character varying NOT NULL,
    topic character varying(255),
    explanation text,
    score numeric(8,2) DEFAULT 1 NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    level character varying(10) DEFAULT NULL::character varying,
    CONSTRAINT exam_questions_difficulty_check CHECK (((difficulty)::text = ANY (ARRAY[('easy'::character varying)::text, ('medium'::character varying)::text, ('hard'::character varying)::text]))),
    CONSTRAINT exam_questions_duration_check CHECK ((((prep_seconds IS NULL) OR (prep_seconds >= 0)) AND ((response_seconds IS NULL) OR (response_seconds >= 0)) AND ((section_seconds IS NULL) OR (section_seconds >= 0)))),
    CONSTRAINT exam_questions_score_check CHECK ((score >= (0)::numeric)),
    CONSTRAINT exam_questions_status_check CHECK (((status)::text = ANY (ARRAY[('active'::character varying)::text, ('inactive'::character varying)::text, ('draft'::character varying)::text, ('archived'::character varying)::text]))),
    CONSTRAINT exam_questions_word_count_check CHECK ((((min_words IS NULL) OR (min_words >= 0)) AND ((max_words IS NULL) OR (max_words >= 0)) AND ((min_words IS NULL) OR (max_words IS NULL) OR (max_words >= min_words))))
);
CREATE SEQUENCE public.exam_questions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.exam_questions_id_seq OWNED BY public.exam_questions.id;
CREATE TABLE public.exam_set_questions (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    exam_set_id integer NOT NULL,
    question_id integer NOT NULL,
    order_number integer NOT NULL,
    score numeric(8,2) DEFAULT 1 NOT NULL,
    section character varying(50),
    part character varying(100),
    group_key character varying(255),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT exam_set_questions_order_check CHECK ((order_number > 0)),
    CONSTRAINT exam_set_questions_score_check CHECK ((score >= (0)::numeric))
);
CREATE SEQUENCE public.exam_set_questions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.exam_set_questions_id_seq OWNED BY public.exam_set_questions.id;
CREATE TABLE public.exam_sets (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    title character varying(255) NOT NULL,
    exam_type character varying(50) NOT NULL,
    format_code character varying(50) NOT NULL,
    description text,
    duration_minutes integer DEFAULT 120 NOT NULL,
    total_score numeric(8,2) DEFAULT 100 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    blueprint jsonb DEFAULT '[]'::jsonb NOT NULL,
    settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT exam_sets_duration_check CHECK ((duration_minutes > 0)),
    CONSTRAINT exam_sets_status_check CHECK (((status)::text = ANY (ARRAY[('draft'::character varying)::text, ('active'::character varying)::text, ('inactive'::character varying)::text, ('archived'::character varying)::text]))),
    CONSTRAINT exam_sets_total_score_check CHECK ((total_score > (0)::numeric))
);
CREATE SEQUENCE public.exam_sets_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.exam_sets_id_seq OWNED BY public.exam_sets.id;
CREATE TABLE public.exam_templates (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    name character varying(255) NOT NULL,
    format_code character varying(50) DEFAULT 'VSTEP_4_SKILLS'::character varying NOT NULL,
    level character varying(10) DEFAULT NULL::character varying,
    description text,
    blueprint jsonb DEFAULT '[]'::jsonb NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying,
    created_by integer,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);
CREATE SEQUENCE public.exam_templates_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.exam_templates_id_seq OWNED BY public.exam_templates.id;
CREATE TABLE public.expenses (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    amount numeric(12,2) NOT NULL,
    category character varying(50) DEFAULT 'other'::character varying NOT NULL,
    description text,
    payment_method character varying(30) DEFAULT 'cash'::character varying NOT NULL,
    expense_date date DEFAULT CURRENT_DATE NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT expenses_amount_check CHECK ((amount > (0)::numeric)),
    CONSTRAINT expenses_category_check CHECK (((category)::text = ANY (ARRAY['salary'::text, 'rent'::text, 'utilities'::text, 'supplies'::text, 'marketing'::text, 'equipment'::text, 'other'::text]))),
    CONSTRAINT expenses_payment_method_check CHECK (((payment_method)::text = ANY (ARRAY['cash'::text, 'transfer'::text, 'card'::text, 'other'::text])))
);
CREATE SEQUENCE public.expenses_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.expenses_id_seq OWNED BY public.expenses.id;
CREATE TABLE public.fee_collection_classes (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    collection_id integer NOT NULL,
    class_id integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.fee_collection_classes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.fee_collection_classes_id_seq OWNED BY public.fee_collection_classes.id;
CREATE TABLE public.fee_collection_items (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    collection_id integer NOT NULL,
    student_id integer NOT NULL,
    amount_due numeric(12,2) DEFAULT 0 NOT NULL,
    amount_paid numeric(12,2) DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT fee_collection_items_amount_check CHECK (((amount_due >= (0)::numeric) AND (amount_paid >= (0)::numeric) AND (amount_paid <= amount_due))),
    CONSTRAINT fee_collection_items_status_check CHECK (((status)::text = ANY (ARRAY[('pending'::character varying)::text, ('partial'::character varying)::text, ('paid'::character varying)::text, ('cancelled'::character varying)::text])))
);
CREATE SEQUENCE public.fee_collection_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.fee_collection_items_id_seq OWNED BY public.fee_collection_items.id;
CREATE TABLE public.fee_collections (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    class_id integer,
    name character varying(255) NOT NULL,
    due_date date,
    total_amount numeric(12,2) DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    description text,
    created_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    collection_code character varying(50),
    fee_template_id integer,
    cycle_type character varying(20) DEFAULT 'monthly'::character varying,
    start_date date,
    end_date date,
    grace_days integer DEFAULT 7,
    scope_type character varying(20) DEFAULT 'class'::character varying,
    cancelled_at timestamp with time zone,
    closed_at timestamp with time zone,
    activated_at timestamp with time zone,
    CONSTRAINT fee_collections_cycle_type_check CHECK (((cycle_type IS NULL) OR ((cycle_type)::text = ANY (ARRAY['monthly'::text, 'semester'::text, 'one_time'::text])))),
    CONSTRAINT fee_collections_date_range_check CHECK (((start_date IS NULL) OR (end_date IS NULL) OR (end_date >= start_date))),
    CONSTRAINT fee_collections_grace_days_check CHECK (((grace_days IS NULL) OR (grace_days >= 0))),
    CONSTRAINT fee_collections_scope_type_check CHECK (((scope_type IS NULL) OR ((scope_type)::text = ANY (ARRAY['class'::text, 'student'::text])))),
    CONSTRAINT fee_collections_status_check CHECK (((status)::text = ANY (ARRAY[('draft'::character varying)::text, ('active'::character varying)::text, ('closed'::character varying)::text, ('cancelled'::character varying)::text]))),
    CONSTRAINT fee_collections_total_amount_check CHECK ((total_amount >= (0)::numeric))
);
CREATE SEQUENCE public.fee_collections_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.fee_collections_id_seq OWNED BY public.fee_collections.id;
CREATE TABLE public.fee_templates (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    name character varying(255) NOT NULL,
    amount numeric(12,2) DEFAULT 0 NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT fee_templates_amount_check CHECK ((amount >= (0)::numeric))
);
CREATE SEQUENCE public.fee_templates_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.fee_templates_id_seq OWNED BY public.fee_templates.id;
CREATE TABLE public.fee_transactions (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    item_id integer NOT NULL,
    amount numeric(12,2) NOT NULL,
    payment_method character varying(30) DEFAULT 'cash'::character varying NOT NULL,
    paid_at timestamp with time zone DEFAULT now() NOT NULL,
    collected_by integer,
    note text,
    is_cancelled boolean DEFAULT false NOT NULL,
    cancelled_at timestamp with time zone,
    cancelled_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    bill_number character varying(50),
    paid_date date,
    CONSTRAINT fee_transactions_amount_check CHECK ((amount > (0)::numeric)),
    CONSTRAINT fee_transactions_cancelled_check CHECK ((((NOT is_cancelled) AND (cancelled_at IS NULL) AND (cancelled_by IS NULL)) OR (is_cancelled AND (cancelled_at IS NOT NULL)))),
    CONSTRAINT fee_transactions_payment_method_check CHECK (((payment_method)::text = ANY (ARRAY[('cash'::character varying)::text, ('transfer'::character varying)::text, ('momo'::character varying)::text, ('zalopay'::character varying)::text, ('vnpay'::character varying)::text, ('card'::character varying)::text, ('other'::character varying)::text])))
);
CREATE SEQUENCE public.fee_transactions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.fee_transactions_id_seq OWNED BY public.fee_transactions.id;
CREATE TABLE public.homework_assignment_classes (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    assignment_id integer NOT NULL,
    class_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.homework_assignment_classes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.homework_assignment_classes_id_seq OWNED BY public.homework_assignment_classes.id;
CREATE TABLE public.homework_assignment_questions (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    assignment_id integer NOT NULL,
    order_number integer DEFAULT 1 NOT NULL,
    question_type character varying(40) NOT NULL,
    question_text text NOT NULL,
    help_text text,
    is_required boolean DEFAULT true NOT NULL,
    score numeric(10,2) DEFAULT 1 NOT NULL,
    correct_answer text,
    options jsonb DEFAULT '[]'::jsonb NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    bank_question_id integer,
    CONSTRAINT homework_assignment_questions_order_check CHECK ((order_number > 0)),
    CONSTRAINT homework_assignment_questions_score_check CHECK ((score >= (0)::numeric)),
    CONSTRAINT homework_assignment_questions_type_check CHECK (((question_type)::text = ANY (ARRAY['true_false'::text, 'multiple_choice_4'::text, 'essay'::text])))
);
CREATE SEQUENCE public.homework_assignment_questions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.homework_assignment_questions_id_seq OWNED BY public.homework_assignment_questions.id;
CREATE TABLE public.homework_assignment_students (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    assignment_id integer NOT NULL,
    student_id integer NOT NULL,
    status character varying(30) DEFAULT 'assigned'::character varying NOT NULL,
    assigned_at timestamp without time zone DEFAULT now() NOT NULL,
    started_at timestamp without time zone,
    submitted_at timestamp without time zone,
    total_score numeric(10,2),
    feedback text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    question_order jsonb,
    option_order jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT homework_assignment_students_score_check CHECK (((total_score IS NULL) OR (total_score >= (0)::numeric))),
    CONSTRAINT homework_assignment_students_status_check CHECK (((status)::text = ANY (ARRAY['assigned'::text, 'in_progress'::text, 'submitted'::text, 'graded'::text, 'revision_required'::text])))
);
CREATE SEQUENCE public.homework_assignment_students_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.homework_assignment_students_id_seq OWNED BY public.homework_assignment_students.id;
CREATE TABLE public.homework_assignments (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    class_id integer,
    title character varying(255) NOT NULL,
    description text,
    instructions text,
    due_date timestamp with time zone,
    allow_late_submission boolean DEFAULT false NOT NULL,
    total_score numeric(10,2) DEFAULT 100 NOT NULL,
    status character varying(30) DEFAULT 'draft'::character varying NOT NULL,
    show_answers_after_submit boolean DEFAULT false NOT NULL,
    show_score_after_submit boolean DEFAULT true NOT NULL,
    require_password boolean DEFAULT false NOT NULL,
    password_hash character varying(255),
    time_limit_minutes integer,
    created_by integer,
    updated_by integer,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    shuffle_questions boolean DEFAULT false NOT NULL,
    CONSTRAINT homework_assignments_password_check CHECK (((NOT require_password) OR (password_hash IS NOT NULL))),
    CONSTRAINT homework_assignments_status_check CHECK (((status)::text = ANY (ARRAY['draft'::text, 'active'::text, 'closed'::text]))),
    CONSTRAINT homework_assignments_time_limit_check CHECK (((time_limit_minutes IS NULL) OR (time_limit_minutes > 0))),
    CONSTRAINT homework_assignments_total_score_check CHECK ((total_score > (0)::numeric))
);
CREATE SEQUENCE public.homework_assignments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.homework_assignments_id_seq OWNED BY public.homework_assignments.id;
CREATE TABLE public.homework_question_bank (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    question_type character varying(30) DEFAULT 'multiple_choice_4'::character varying NOT NULL,
    question_text text NOT NULL,
    help_text text,
    score numeric(10,2) DEFAULT 1 NOT NULL,
    correct_answer character varying(20),
    options jsonb DEFAULT '[]'::jsonb NOT NULL,
    category character varying(150),
    created_by integer,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT homework_question_bank_score_check CHECK ((score >= (0)::numeric)),
    CONSTRAINT homework_question_bank_type_check CHECK (((question_type)::text = ANY (ARRAY['true_false'::text, 'multiple_choice_4'::text, 'essay'::text])))
);
CREATE SEQUENCE public.homework_question_bank_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.homework_question_bank_id_seq OWNED BY public.homework_question_bank.id;
CREATE TABLE public.homework_submissions (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    assignment_student_id integer NOT NULL,
    answers jsonb DEFAULT '[]'::jsonb NOT NULL,
    status character varying(30) DEFAULT 'submitted'::character varying NOT NULL,
    total_score numeric(10,2) DEFAULT 0 NOT NULL,
    feedback text,
    submitted_by integer,
    submitted_at timestamp without time zone DEFAULT now() NOT NULL,
    graded_by integer,
    graded_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT homework_submissions_score_check CHECK ((total_score >= (0)::numeric)),
    CONSTRAINT homework_submissions_status_check CHECK (((status)::text = ANY (ARRAY['draft'::text, 'submitted'::text, 'graded'::text])))
);
CREATE SEQUENCE public.homework_submissions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.homework_submissions_id_seq OWNED BY public.homework_submissions.id;
CREATE TABLE public.mock_exam_students (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    mock_exam_id integer NOT NULL,
    student_id integer NOT NULL,
    status character varying(20) DEFAULT 'assigned'::character varying NOT NULL,
    started_at timestamp with time zone,
    submitted_at timestamp with time zone,
    objective_score numeric(8,2) DEFAULT 0 NOT NULL,
    manual_score numeric(8,2) DEFAULT 0 NOT NULL,
    total_score numeric(8,2) DEFAULT 0 NOT NULL,
    overall_score numeric(8,2),
    skill_score_breakdown jsonb DEFAULT '{}'::jsonb NOT NULL,
    feedback text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    paused_at timestamp with time zone,
    grading_status character varying(30) DEFAULT 'not_required'::character varying NOT NULL,
    published_at timestamp with time zone,
    published_by integer,
    CONSTRAINT mock_exam_students_score_check CHECK (((objective_score >= (0)::numeric) AND (manual_score >= (0)::numeric) AND (total_score >= (0)::numeric) AND ((overall_score IS NULL) OR (overall_score >= (0)::numeric)))),
    CONSTRAINT mock_exam_students_status_check CHECK (((status)::text = ANY (ARRAY[('assigned'::character varying)::text, ('in_progress'::character varying)::text, ('submitted'::character varying)::text, ('graded'::character varying)::text, ('absent'::character varying)::text])))
);
CREATE SEQUENCE public.mock_exam_students_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.mock_exam_students_id_seq OWNED BY public.mock_exam_students.id;
CREATE TABLE public.mock_exams (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    exam_set_id integer NOT NULL,
    class_id integer,
    title character varying(255) NOT NULL,
    start_time timestamp with time zone,
    end_time timestamp with time zone,
    duration_minutes integer DEFAULT 120 NOT NULL,
    attempt_limit integer DEFAULT 1 NOT NULL,
    show_result boolean DEFAULT true NOT NULL,
    status character varying(20) DEFAULT 'upcoming'::character varying NOT NULL,
    note text,
    created_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT mock_exams_attempt_limit_check CHECK ((attempt_limit >= 0)),
    CONSTRAINT mock_exams_duration_check CHECK ((duration_minutes > 0)),
    CONSTRAINT mock_exams_status_check CHECK (((status)::text = ANY (ARRAY[('upcoming'::character varying)::text, ('active'::character varying)::text, ('closed'::character varying)::text, ('cancelled'::character varying)::text]))),
    CONSTRAINT mock_exams_time_range_check CHECK (((start_time IS NULL) OR (end_time IS NULL) OR (end_time > start_time)))
);
CREATE SEQUENCE public.mock_exams_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.mock_exams_id_seq OWNED BY public.mock_exams.id;
CREATE TABLE public.notifications (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    user_id integer NOT NULL,
    type character varying(50) DEFAULT 'system'::character varying NOT NULL,
    title character varying(255) NOT NULL,
    message text,
    link character varying(255),
    is_read boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.notifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.notifications_id_seq OWNED BY public.notifications.id;
CREATE TABLE public.roles (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    user_id integer NOT NULL,
    role_type character varying(20) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT roles_role_type_check CHECK (((role_type)::text = ANY (ARRAY[('admin'::character varying)::text, ('teacher'::character varying)::text, ('student'::character varying)::text, ('staff'::character varying)::text])))
);
CREATE SEQUENCE public.roles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.roles_id_seq OWNED BY public.roles.id;
CREATE TABLE public.rooms (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    branch_id integer NOT NULL,
    name character varying(100) NOT NULL,
    code character varying(20),
    capacity integer DEFAULT 0,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT rooms_capacity_check CHECK (((capacity IS NULL) OR (capacity >= 0))),
    CONSTRAINT rooms_status_check CHECK (((status)::text = ANY (ARRAY[('active'::character varying)::text, ('maintenance'::character varying)::text, ('inactive'::character varying)::text])))
);
CREATE SEQUENCE public.rooms_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.rooms_id_seq OWNED BY public.rooms.id;
CREATE TABLE public.schedule_changes (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    schedule_id integer NOT NULL,
    change_type character varying(30) NOT NULL,
    reason text,
    old_session_date date,
    new_session_date date,
    old_start_time time without time zone,
    new_start_time time without time zone,
    old_end_time time without time zone,
    new_end_time time without time zone,
    old_room_id integer,
    new_room_id integer,
    old_teacher_id integer,
    new_teacher_id integer,
    changed_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT schedule_changes_change_type_check CHECK (((change_type)::text = ANY (ARRAY[('reschedule'::character varying)::text, ('teacher_change'::character varying)::text, ('room_change'::character varying)::text, ('status_change'::character varying)::text])))
);
CREATE SEQUENCE public.schedule_changes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.schedule_changes_id_seq OWNED BY public.schedule_changes.id;
CREATE TABLE public.schedules (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    class_id integer NOT NULL,
    room_id integer,
    teacher_id integer,
    session_date date NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    session_number integer,
    status character varying(20) DEFAULT 'scheduled'::character varying NOT NULL,
    note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT schedules_session_number_check CHECK (((session_number IS NULL) OR (session_number > 0))),
    CONSTRAINT schedules_status_check CHECK (((status)::text = ANY (ARRAY[('scheduled'::character varying)::text, ('completed'::character varying)::text, ('cancelled'::character varying)::text, ('postponed'::character varying)::text]))),
    CONSTRAINT schedules_time_check CHECK ((end_time > start_time))
);
CREATE SEQUENCE public.schedules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.schedules_id_seq OWNED BY public.schedules.id;
CREATE TABLE public.staff_profiles (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    user_id integer NOT NULL,
    staff_code character varying(20) NOT NULL,
    "position" character varying(100),
    branch_id integer,
    start_date date,
    bank_account character varying(255),
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.staff_profiles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.staff_profiles_id_seq OWNED BY public.staff_profiles.id;
CREATE TABLE public.student_exam_answers (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    attempt_id integer NOT NULL,
    mock_exam_student_id integer NOT NULL,
    question_id integer NOT NULL,
    selected_option_id integer,
    answer_text text,
    is_correct boolean,
    score numeric(8,2) DEFAULT 0 NOT NULL,
    recording_url text,
    duration_seconds integer,
    word_count integer,
    char_count integer,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    graded_by integer,
    graded_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT student_exam_answers_value_check CHECK (((score >= (0)::numeric) AND ((duration_seconds IS NULL) OR (duration_seconds >= 0)) AND ((word_count IS NULL) OR (word_count >= 0)) AND ((char_count IS NULL) OR (char_count >= 0))))
);
CREATE SEQUENCE public.student_exam_answers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.student_exam_answers_id_seq OWNED BY public.student_exam_answers.id;
CREATE TABLE public.student_exam_attempts (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    mock_exam_student_id integer NOT NULL,
    attempt_no integer NOT NULL,
    status character varying(20) DEFAULT 'in_progress'::character varying NOT NULL,
    started_at timestamp with time zone DEFAULT now(),
    submitted_at timestamp with time zone,
    objective_score numeric(8,2) DEFAULT 0 NOT NULL,
    manual_score numeric(8,2) DEFAULT 0 NOT NULL,
    total_score numeric(8,2) DEFAULT 0 NOT NULL,
    overall_score numeric(8,2),
    skill_score_breakdown jsonb DEFAULT '{}'::jsonb NOT NULL,
    feedback text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    grading_status character varying(30) DEFAULT 'not_required'::character varying NOT NULL,
    published_at timestamp with time zone,
    published_by integer,
    CONSTRAINT student_exam_attempts_attempt_no_check CHECK ((attempt_no > 0)),
    CONSTRAINT student_exam_attempts_score_check CHECK (((objective_score >= (0)::numeric) AND (manual_score >= (0)::numeric) AND (total_score >= (0)::numeric) AND ((overall_score IS NULL) OR (overall_score >= (0)::numeric)))),
    CONSTRAINT student_exam_attempts_status_check CHECK (((status)::text = ANY (ARRAY[('in_progress'::character varying)::text, ('submitted'::character varying)::text, ('graded'::character varying)::text, ('expired'::character varying)::text, ('cancelled'::character varying)::text])))
);
CREATE SEQUENCE public.student_exam_attempts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.student_exam_attempts_id_seq OWNED BY public.student_exam_attempts.id;
CREATE TABLE public.student_profiles (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    user_id integer NOT NULL,
    student_code character varying(20) NOT NULL,
    enrollment_date date,
    study_status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT student_profiles_study_status_check CHECK (((study_status)::text = ANY (ARRAY[('active'::character varying)::text, ('completed'::character varying)::text, ('suspended'::character varying)::text, ('dropped'::character varying)::text])))
);
CREATE SEQUENCE public.student_profiles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.student_profiles_id_seq OWNED BY public.student_profiles.id;
CREATE TABLE public.teacher_profiles (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    user_id integer NOT NULL,
    teacher_code character varying(20) NOT NULL,
    specialization text,
    qualifications text,
    start_date date,
    bank_account character varying(255),
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.teacher_profiles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.teacher_profiles_id_seq OWNED BY public.teacher_profiles.id;
CREATE TABLE public.tenants (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    slug character varying(100) NOT NULL,
    logo_url text,
    address text,
    phone character varying(20),
    email character varying(255),
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE SEQUENCE public.tenants_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.tenants_id_seq OWNED BY public.tenants.id;
CREATE TABLE public.users (
    id integer NOT NULL,
    tenant_id integer NOT NULL,
    full_name character varying(255) NOT NULL,
    email character varying(255),
    phone character varying(20),
    gender character varying(10),
    date_of_birth date,
    address text,
    avatar_url text,
    password_hash character varying(255),
    google_id character varying(255),
    is_active boolean DEFAULT true NOT NULL,
    last_login_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT users_gender_check CHECK (((gender)::text = ANY (ARRAY[('male'::character varying)::text, ('female'::character varying)::text, ('other'::character varying)::text])))
);
CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;
ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;
ALTER TABLE ONLY public.activity_logs ALTER COLUMN id SET DEFAULT nextval('public.activity_logs_id_seq'::regclass);
ALTER TABLE ONLY public.attendance ALTER COLUMN id SET DEFAULT nextval('public.attendance_id_seq'::regclass);
ALTER TABLE ONLY public.branches ALTER COLUMN id SET DEFAULT nextval('public.branches_id_seq'::regclass);
ALTER TABLE ONLY public.class_students ALTER COLUMN id SET DEFAULT nextval('public.class_students_id_seq'::regclass);
ALTER TABLE ONLY public.class_teachers ALTER COLUMN id SET DEFAULT nextval('public.class_teachers_id_seq'::regclass);
ALTER TABLE ONLY public.class_weekly_schedules ALTER COLUMN id SET DEFAULT nextval('public.class_weekly_schedules_id_seq'::regclass);
ALTER TABLE ONLY public.classes ALTER COLUMN id SET DEFAULT nextval('public.classes_id_seq'::regclass);
ALTER TABLE ONLY public.exam_answer_gradings ALTER COLUMN id SET DEFAULT nextval('public.exam_answer_gradings_id_seq'::regclass);
ALTER TABLE ONLY public.exam_grading_runs ALTER COLUMN id SET DEFAULT nextval('public.exam_grading_runs_id_seq'::regclass);
ALTER TABLE ONLY public.exam_question_groups ALTER COLUMN id SET DEFAULT nextval('public.exam_question_groups_id_seq'::regclass);
ALTER TABLE ONLY public.exam_question_options ALTER COLUMN id SET DEFAULT nextval('public.exam_question_options_id_seq'::regclass);
ALTER TABLE ONLY public.exam_questions ALTER COLUMN id SET DEFAULT nextval('public.exam_questions_id_seq'::regclass);
ALTER TABLE ONLY public.exam_set_questions ALTER COLUMN id SET DEFAULT nextval('public.exam_set_questions_id_seq'::regclass);
ALTER TABLE ONLY public.exam_sets ALTER COLUMN id SET DEFAULT nextval('public.exam_sets_id_seq'::regclass);
ALTER TABLE ONLY public.exam_templates ALTER COLUMN id SET DEFAULT nextval('public.exam_templates_id_seq'::regclass);
ALTER TABLE ONLY public.expenses ALTER COLUMN id SET DEFAULT nextval('public.expenses_id_seq'::regclass);
ALTER TABLE ONLY public.fee_collection_classes ALTER COLUMN id SET DEFAULT nextval('public.fee_collection_classes_id_seq'::regclass);
ALTER TABLE ONLY public.fee_collection_items ALTER COLUMN id SET DEFAULT nextval('public.fee_collection_items_id_seq'::regclass);
ALTER TABLE ONLY public.fee_collections ALTER COLUMN id SET DEFAULT nextval('public.fee_collections_id_seq'::regclass);
ALTER TABLE ONLY public.fee_templates ALTER COLUMN id SET DEFAULT nextval('public.fee_templates_id_seq'::regclass);
ALTER TABLE ONLY public.fee_transactions ALTER COLUMN id SET DEFAULT nextval('public.fee_transactions_id_seq'::regclass);
ALTER TABLE ONLY public.homework_assignment_classes ALTER COLUMN id SET DEFAULT nextval('public.homework_assignment_classes_id_seq'::regclass);
ALTER TABLE ONLY public.homework_assignment_questions ALTER COLUMN id SET DEFAULT nextval('public.homework_assignment_questions_id_seq'::regclass);
ALTER TABLE ONLY public.homework_assignment_students ALTER COLUMN id SET DEFAULT nextval('public.homework_assignment_students_id_seq'::regclass);
ALTER TABLE ONLY public.homework_assignments ALTER COLUMN id SET DEFAULT nextval('public.homework_assignments_id_seq'::regclass);
ALTER TABLE ONLY public.homework_question_bank ALTER COLUMN id SET DEFAULT nextval('public.homework_question_bank_id_seq'::regclass);
ALTER TABLE ONLY public.homework_submissions ALTER COLUMN id SET DEFAULT nextval('public.homework_submissions_id_seq'::regclass);
ALTER TABLE ONLY public.mock_exam_students ALTER COLUMN id SET DEFAULT nextval('public.mock_exam_students_id_seq'::regclass);
ALTER TABLE ONLY public.mock_exams ALTER COLUMN id SET DEFAULT nextval('public.mock_exams_id_seq'::regclass);
ALTER TABLE ONLY public.notifications ALTER COLUMN id SET DEFAULT nextval('public.notifications_id_seq'::regclass);
ALTER TABLE ONLY public.roles ALTER COLUMN id SET DEFAULT nextval('public.roles_id_seq'::regclass);
ALTER TABLE ONLY public.rooms ALTER COLUMN id SET DEFAULT nextval('public.rooms_id_seq'::regclass);
ALTER TABLE ONLY public.schedule_changes ALTER COLUMN id SET DEFAULT nextval('public.schedule_changes_id_seq'::regclass);
ALTER TABLE ONLY public.schedules ALTER COLUMN id SET DEFAULT nextval('public.schedules_id_seq'::regclass);
ALTER TABLE ONLY public.staff_profiles ALTER COLUMN id SET DEFAULT nextval('public.staff_profiles_id_seq'::regclass);
ALTER TABLE ONLY public.student_exam_answers ALTER COLUMN id SET DEFAULT nextval('public.student_exam_answers_id_seq'::regclass);
ALTER TABLE ONLY public.student_exam_attempts ALTER COLUMN id SET DEFAULT nextval('public.student_exam_attempts_id_seq'::regclass);
ALTER TABLE ONLY public.student_profiles ALTER COLUMN id SET DEFAULT nextval('public.student_profiles_id_seq'::regclass);
ALTER TABLE ONLY public.teacher_profiles ALTER COLUMN id SET DEFAULT nextval('public.teacher_profiles_id_seq'::regclass);
ALTER TABLE ONLY public.tenants ALTER COLUMN id SET DEFAULT nextval('public.tenants_id_seq'::regclass);
ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);
ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT activity_logs_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_schedule_id_student_id_key UNIQUE (schedule_id, student_id);
ALTER TABLE ONLY public.branches
    ADD CONSTRAINT branches_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.branches
    ADD CONSTRAINT branches_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.class_students
    ADD CONSTRAINT class_students_class_id_student_id_key UNIQUE (class_id, student_id);
ALTER TABLE ONLY public.class_students
    ADD CONSTRAINT class_students_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.class_teachers
    ADD CONSTRAINT class_teachers_class_id_teacher_id_key UNIQUE (class_id, teacher_id);
ALTER TABLE ONLY public.class_teachers
    ADD CONSTRAINT class_teachers_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.class_weekly_schedules
    ADD CONSTRAINT class_weekly_schedules_class_id_weekday_key UNIQUE (class_id, weekday);
ALTER TABLE ONLY public.class_weekly_schedules
    ADD CONSTRAINT class_weekly_schedules_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.document_counters
    ADD CONSTRAINT document_counters_pkey PRIMARY KEY (tenant_id, document_type, counter_year, counter_month);
ALTER TABLE ONLY public.exam_answer_gradings
    ADD CONSTRAINT exam_answer_gradings_grading_run_id_answer_id_key UNIQUE (grading_run_id, answer_id);
ALTER TABLE ONLY public.exam_answer_gradings
    ADD CONSTRAINT exam_answer_gradings_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.exam_grading_runs
    ADD CONSTRAINT exam_grading_runs_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.exam_question_groups
    ADD CONSTRAINT exam_question_groups_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.exam_question_groups
    ADD CONSTRAINT exam_question_groups_tenant_group_key UNIQUE (tenant_id, group_key);
ALTER TABLE ONLY public.exam_question_options
    ADD CONSTRAINT exam_question_options_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.exam_question_options
    ADD CONSTRAINT exam_question_options_question_id_id_key UNIQUE (question_id, id);
ALTER TABLE ONLY public.exam_question_options
    ADD CONSTRAINT exam_question_options_question_label_key UNIQUE (question_id, option_label);
ALTER TABLE ONLY public.exam_questions
    ADD CONSTRAINT exam_questions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.exam_questions
    ADD CONSTRAINT exam_questions_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.exam_set_questions
    ADD CONSTRAINT exam_set_questions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.exam_set_questions
    ADD CONSTRAINT exam_set_questions_set_order_key UNIQUE (exam_set_id, order_number);
ALTER TABLE ONLY public.exam_set_questions
    ADD CONSTRAINT exam_set_questions_set_question_key UNIQUE (exam_set_id, question_id);
ALTER TABLE ONLY public.exam_sets
    ADD CONSTRAINT exam_sets_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.exam_sets
    ADD CONSTRAINT exam_sets_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.exam_templates
    ADD CONSTRAINT exam_templates_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.fee_collection_classes
    ADD CONSTRAINT fee_collection_classes_collection_id_class_id_key UNIQUE (collection_id, class_id);
ALTER TABLE ONLY public.fee_collection_classes
    ADD CONSTRAINT fee_collection_classes_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.fee_collection_items
    ADD CONSTRAINT fee_collection_items_collection_id_student_id_key UNIQUE (collection_id, student_id);
ALTER TABLE ONLY public.fee_collection_items
    ADD CONSTRAINT fee_collection_items_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.fee_collection_items
    ADD CONSTRAINT fee_collection_items_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.fee_collections
    ADD CONSTRAINT fee_collections_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.fee_collections
    ADD CONSTRAINT fee_collections_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.fee_templates
    ADD CONSTRAINT fee_templates_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.fee_templates
    ADD CONSTRAINT fee_templates_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.fee_transactions
    ADD CONSTRAINT fee_transactions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.homework_assignment_classes
    ADD CONSTRAINT homework_assignment_classes_assignment_id_class_id_key UNIQUE (assignment_id, class_id);
ALTER TABLE ONLY public.homework_assignment_classes
    ADD CONSTRAINT homework_assignment_classes_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.homework_assignment_questions
    ADD CONSTRAINT homework_assignment_questions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.homework_assignment_students
    ADD CONSTRAINT homework_assignment_students_assignment_id_student_id_key UNIQUE (assignment_id, student_id);
ALTER TABLE ONLY public.homework_assignment_students
    ADD CONSTRAINT homework_assignment_students_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.homework_assignment_students
    ADD CONSTRAINT homework_assignment_students_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.homework_assignments
    ADD CONSTRAINT homework_assignments_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.homework_assignments
    ADD CONSTRAINT homework_assignments_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.homework_question_bank
    ADD CONSTRAINT homework_question_bank_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.homework_question_bank
    ADD CONSTRAINT homework_question_bank_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.homework_submissions
    ADD CONSTRAINT homework_submissions_assignment_student_id_key UNIQUE (assignment_student_id);
ALTER TABLE ONLY public.homework_submissions
    ADD CONSTRAINT homework_submissions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.mock_exam_students
    ADD CONSTRAINT mock_exam_students_exam_student_key UNIQUE (mock_exam_id, student_id);
ALTER TABLE ONLY public.mock_exam_students
    ADD CONSTRAINT mock_exam_students_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.mock_exam_students
    ADD CONSTRAINT mock_exam_students_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.mock_exams
    ADD CONSTRAINT mock_exams_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.mock_exams
    ADD CONSTRAINT mock_exams_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_tenant_id_user_id_role_type_key UNIQUE (tenant_id, user_id, role_type);
ALTER TABLE ONLY public.rooms
    ADD CONSTRAINT rooms_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.rooms
    ADD CONSTRAINT rooms_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.schedules
    ADD CONSTRAINT schedules_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.schedules
    ADD CONSTRAINT schedules_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.staff_profiles
    ADD CONSTRAINT staff_profiles_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.staff_profiles
    ADD CONSTRAINT staff_profiles_tenant_id_staff_code_key UNIQUE (tenant_id, staff_code);
ALTER TABLE ONLY public.staff_profiles
    ADD CONSTRAINT staff_profiles_tenant_user_key UNIQUE (tenant_id, user_id);
ALTER TABLE ONLY public.student_exam_answers
    ADD CONSTRAINT student_exam_answers_attempt_question_key UNIQUE (attempt_id, question_id);
ALTER TABLE ONLY public.student_exam_answers
    ADD CONSTRAINT student_exam_answers_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.student_exam_attempts
    ADD CONSTRAINT student_exam_attempts_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.student_exam_attempts
    ADD CONSTRAINT student_exam_attempts_student_attempt_key UNIQUE (mock_exam_student_id, attempt_no);
ALTER TABLE ONLY public.student_exam_attempts
    ADD CONSTRAINT student_exam_attempts_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.student_profiles
    ADD CONSTRAINT student_profiles_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.student_profiles
    ADD CONSTRAINT student_profiles_tenant_id_student_code_key UNIQUE (tenant_id, student_code);
ALTER TABLE ONLY public.student_profiles
    ADD CONSTRAINT student_profiles_tenant_user_key UNIQUE (tenant_id, user_id);
ALTER TABLE ONLY public.teacher_profiles
    ADD CONSTRAINT teacher_profiles_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.teacher_profiles
    ADD CONSTRAINT teacher_profiles_tenant_id_teacher_code_key UNIQUE (tenant_id, teacher_code);
ALTER TABLE ONLY public.teacher_profiles
    ADD CONSTRAINT teacher_profiles_tenant_user_key UNIQUE (tenant_id, user_id);
ALTER TABLE ONLY public.tenants
    ADD CONSTRAINT tenants_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.tenants
    ADD CONSTRAINT tenants_slug_key UNIQUE (slug);
ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_tenant_id_email_key UNIQUE (tenant_id, email);
ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_tenant_id_id_key UNIQUE (tenant_id, id);
ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_tenant_id_phone_key UNIQUE (tenant_id, phone);
CREATE INDEX idx_activity_logs_action ON public.activity_logs USING btree (tenant_id, action_type);
CREATE INDEX idx_activity_logs_actor ON public.activity_logs USING btree (tenant_id, actor_id);
CREATE INDEX idx_activity_logs_entity ON public.activity_logs USING btree (tenant_id, entity_type, entity_id);
CREATE INDEX idx_activity_logs_tenant_created ON public.activity_logs USING btree (tenant_id, created_at DESC);
CREATE INDEX idx_attendance_schedule ON public.attendance USING btree (schedule_id);
CREATE INDEX idx_attendance_student ON public.attendance USING btree (student_id);
CREATE INDEX idx_class_weekly_class ON public.class_weekly_schedules USING btree (class_id);
CREATE INDEX idx_classes_branch ON public.classes USING btree (branch_id);
CREATE INDEX idx_classes_tenant ON public.classes USING btree (tenant_id);
CREATE INDEX idx_exam_answer_gradings_run ON public.exam_answer_gradings USING btree (tenant_id, grading_run_id);
CREATE INDEX idx_exam_grading_runs_attempt ON public.exam_grading_runs USING btree (tenant_id, attempt_id, created_at DESC);
CREATE INDEX idx_exam_grading_runs_status ON public.exam_grading_runs USING btree (tenant_id, status, created_at);
CREATE INDEX idx_exam_grading_runs_student ON public.exam_grading_runs USING btree (tenant_id, mock_exam_student_id, created_at DESC);
CREATE INDEX idx_exam_question_groups_format_skill_part ON public.exam_question_groups USING btree (format_code, skill, part);
CREATE INDEX idx_exam_question_groups_tenant ON public.exam_question_groups USING btree (tenant_id);
CREATE INDEX idx_exam_question_groups_tenant_key ON public.exam_question_groups USING btree (tenant_id, group_key);
CREATE INDEX idx_exam_question_options_question ON public.exam_question_options USING btree (question_id);
CREATE INDEX idx_exam_questions_format_skill_part ON public.exam_questions USING btree (format_code, skill, part);
CREATE INDEX idx_exam_questions_group_key ON public.exam_questions USING btree (tenant_id, group_key);
CREATE INDEX idx_exam_questions_tenant ON public.exam_questions USING btree (tenant_id);
CREATE INDEX idx_exam_questions_tenant_format_skill ON public.exam_questions USING btree (tenant_id, format_code, skill, part);
CREATE INDEX idx_exam_set_questions_set ON public.exam_set_questions USING btree (exam_set_id);
CREATE INDEX idx_exam_sets_tenant ON public.exam_sets USING btree (tenant_id);
CREATE INDEX idx_exam_templates_tenant ON public.exam_templates USING btree (tenant_id);
CREATE INDEX idx_expenses_date ON public.expenses USING btree (expense_date);
CREATE INDEX idx_expenses_tenant ON public.expenses USING btree (tenant_id);
CREATE INDEX idx_fee_coll_classes ON public.fee_collection_classes USING btree (collection_id);
CREATE INDEX idx_fee_collection_items_tenant ON public.fee_collection_items USING btree (tenant_id);
CREATE INDEX idx_fee_collections_tenant ON public.fee_collections USING btree (tenant_id);
CREATE INDEX idx_fee_items_collection ON public.fee_collection_items USING btree (collection_id);
CREATE INDEX idx_fee_transactions_item ON public.fee_transactions USING btree (item_id);
CREATE INDEX idx_fee_transactions_tenant ON public.fee_transactions USING btree (tenant_id);
CREATE INDEX idx_homework_assignment_classes_assignment ON public.homework_assignment_classes USING btree (tenant_id, assignment_id);
CREATE INDEX idx_homework_assignment_classes_class ON public.homework_assignment_classes USING btree (tenant_id, class_id);
CREATE INDEX idx_homework_assignment_questions_bank ON public.homework_assignment_questions USING btree (bank_question_id);
CREATE INDEX idx_homework_assignment_students_assignment ON public.homework_assignment_students USING btree (tenant_id, assignment_id);
CREATE INDEX idx_homework_assignment_students_student ON public.homework_assignment_students USING btree (tenant_id, student_id);
CREATE INDEX idx_homework_assignments_tenant_class ON public.homework_assignments USING btree (tenant_id, class_id);
CREATE INDEX idx_homework_assignments_tenant_status ON public.homework_assignments USING btree (tenant_id, status);
CREATE INDEX idx_homework_question_bank_category ON public.homework_question_bank USING btree (tenant_id, category);
CREATE INDEX idx_homework_question_bank_tenant ON public.homework_question_bank USING btree (tenant_id);
CREATE INDEX idx_homework_questions_assignment ON public.homework_assignment_questions USING btree (tenant_id, assignment_id, order_number);
CREATE INDEX idx_homework_submissions_tenant_status ON public.homework_submissions USING btree (tenant_id, status);
CREATE INDEX idx_mock_exam_students_exam ON public.mock_exam_students USING btree (mock_exam_id);
CREATE INDEX idx_mock_exam_students_mock ON public.mock_exam_students USING btree (mock_exam_id);
CREATE INDEX idx_mock_exam_students_student ON public.mock_exam_students USING btree (student_id);
CREATE INDEX idx_mock_exams_tenant ON public.mock_exams USING btree (tenant_id);
CREATE INDEX idx_notifications_tenant_user ON public.notifications USING btree (tenant_id, user_id, is_read, created_at DESC);
CREATE INDEX idx_roles_user ON public.roles USING btree (user_id, tenant_id);
CREATE INDEX idx_schedule_changes_schedule ON public.schedule_changes USING btree (schedule_id);
CREATE INDEX idx_schedules_class ON public.schedules USING btree (class_id);
CREATE INDEX idx_schedules_date ON public.schedules USING btree (session_date);
CREATE INDEX idx_schedules_room_date ON public.schedules USING btree (room_id, session_date);
CREATE INDEX idx_schedules_teacher_date ON public.schedules USING btree (teacher_id, session_date);
CREATE INDEX idx_student_exam_answers_attempt ON public.student_exam_answers USING btree (attempt_id);
CREATE INDEX idx_student_exam_answers_student ON public.student_exam_answers USING btree (mock_exam_student_id);
CREATE INDEX idx_student_exam_attempts_student ON public.student_exam_attempts USING btree (mock_exam_student_id);
CREATE INDEX idx_users_email ON public.users USING btree (email);
CREATE INDEX idx_users_tenant ON public.users USING btree (tenant_id);
CREATE UNIQUE INDEX uq_branches_tenant_code ON public.branches USING btree (tenant_id, code) WHERE (code IS NOT NULL);
CREATE UNIQUE INDEX uq_classes_tenant_code ON public.classes USING btree (tenant_id, code) WHERE (code IS NOT NULL);
CREATE UNIQUE INDEX uq_fee_collections_tenant_code ON public.fee_collections USING btree (tenant_id, collection_code) WHERE (collection_code IS NOT NULL);
CREATE UNIQUE INDEX uq_fee_transactions_tenant_bill ON public.fee_transactions USING btree (tenant_id, bill_number) WHERE (bill_number IS NOT NULL);
CREATE UNIQUE INDEX uq_rooms_tenant_branch_code ON public.rooms USING btree (tenant_id, branch_id, code) WHERE (code IS NOT NULL);
CREATE UNIQUE INDEX uq_users_tenant_email_ci ON public.users USING btree (tenant_id, lower((email)::text)) WHERE (email IS NOT NULL);
CREATE TRIGGER trg_bill_number BEFORE INSERT ON public.fee_transactions FOR EACH ROW EXECUTE FUNCTION public.generate_bill_number();
CREATE TRIGGER update_branches_updated_at BEFORE UPDATE ON public.branches FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_class_weekly_schedules_updated_at BEFORE UPDATE ON public.class_weekly_schedules FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_classes_updated_at BEFORE UPDATE ON public.classes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_exam_question_groups_updated_at BEFORE UPDATE ON public.exam_question_groups FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_exam_questions_updated_at BEFORE UPDATE ON public.exam_questions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_exam_sets_updated_at BEFORE UPDATE ON public.exam_sets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_expenses_updated_at BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_fee_collection_items_updated_at BEFORE UPDATE ON public.fee_collection_items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_fee_collections_updated_at BEFORE UPDATE ON public.fee_collections FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_fee_templates_updated_at BEFORE UPDATE ON public.fee_templates FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_mock_exam_students_updated_at BEFORE UPDATE ON public.mock_exam_students FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_mock_exams_updated_at BEFORE UPDATE ON public.mock_exams FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_rooms_updated_at BEFORE UPDATE ON public.rooms FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_schedules_updated_at BEFORE UPDATE ON public.schedules FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_staff_profiles_updated_at BEFORE UPDATE ON public.staff_profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_student_exam_answers_updated_at BEFORE UPDATE ON public.student_exam_answers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_student_exam_attempts_updated_at BEFORE UPDATE ON public.student_exam_attempts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_student_profiles_updated_at BEFORE UPDATE ON public.student_profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_teacher_profiles_updated_at BEFORE UPDATE ON public.teacher_profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON public.tenants FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT activity_logs_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT activity_logs_tenant_actor_fkey FOREIGN KEY (tenant_id, actor_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT activity_logs_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_schedule_id_fkey FOREIGN KEY (schedule_id) REFERENCES public.schedules(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_tenant_recorded_by_fkey FOREIGN KEY (tenant_id, recorded_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_tenant_schedule_fkey FOREIGN KEY (tenant_id, schedule_id) REFERENCES public.schedules(tenant_id, id);
ALTER TABLE ONLY public.attendance
    ADD CONSTRAINT attendance_tenant_student_fkey FOREIGN KEY (tenant_id, student_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.branches
    ADD CONSTRAINT branches_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.class_students
    ADD CONSTRAINT class_students_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.class_students
    ADD CONSTRAINT class_students_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.class_students
    ADD CONSTRAINT class_students_tenant_class_fkey FOREIGN KEY (tenant_id, class_id) REFERENCES public.classes(tenant_id, id);
ALTER TABLE ONLY public.class_students
    ADD CONSTRAINT class_students_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.class_students
    ADD CONSTRAINT class_students_tenant_student_fkey FOREIGN KEY (tenant_id, student_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.class_teachers
    ADD CONSTRAINT class_teachers_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.class_teachers
    ADD CONSTRAINT class_teachers_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.class_teachers
    ADD CONSTRAINT class_teachers_tenant_class_fkey FOREIGN KEY (tenant_id, class_id) REFERENCES public.classes(tenant_id, id);
ALTER TABLE ONLY public.class_teachers
    ADD CONSTRAINT class_teachers_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.class_teachers
    ADD CONSTRAINT class_teachers_tenant_teacher_fkey FOREIGN KEY (tenant_id, teacher_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.class_weekly_schedules
    ADD CONSTRAINT class_weekly_schedules_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.class_weekly_schedules
    ADD CONSTRAINT class_weekly_schedules_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.class_weekly_schedules
    ADD CONSTRAINT class_weekly_schedules_tenant_class_fkey FOREIGN KEY (tenant_id, class_id) REFERENCES public.classes(tenant_id, id);
ALTER TABLE ONLY public.class_weekly_schedules
    ADD CONSTRAINT class_weekly_schedules_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.class_weekly_schedules
    ADD CONSTRAINT class_weekly_schedules_tenant_room_fkey FOREIGN KEY (tenant_id, room_id) REFERENCES public.rooms(tenant_id, id);
ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_tenant_branch_fkey FOREIGN KEY (tenant_id, branch_id) REFERENCES public.branches(tenant_id, id);
ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.document_counters
    ADD CONSTRAINT document_counters_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_answer_gradings
    ADD CONSTRAINT exam_answer_gradings_answer_id_fkey FOREIGN KEY (answer_id) REFERENCES public.student_exam_answers(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_answer_gradings
    ADD CONSTRAINT exam_answer_gradings_grading_run_id_fkey FOREIGN KEY (grading_run_id) REFERENCES public.exam_grading_runs(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_answer_gradings
    ADD CONSTRAINT exam_answer_gradings_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.exam_questions(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_answer_gradings
    ADD CONSTRAINT exam_answer_gradings_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_grading_runs
    ADD CONSTRAINT exam_grading_runs_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES public.student_exam_attempts(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_grading_runs
    ADD CONSTRAINT exam_grading_runs_mock_exam_student_id_fkey FOREIGN KEY (mock_exam_student_id) REFERENCES public.mock_exam_students(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_grading_runs
    ADD CONSTRAINT exam_grading_runs_published_by_fkey FOREIGN KEY (published_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.exam_grading_runs
    ADD CONSTRAINT exam_grading_runs_requested_by_fkey FOREIGN KEY (requested_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.exam_grading_runs
    ADD CONSTRAINT exam_grading_runs_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.exam_grading_runs
    ADD CONSTRAINT exam_grading_runs_supersedes_run_id_fkey FOREIGN KEY (supersedes_run_id) REFERENCES public.exam_grading_runs(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.exam_grading_runs
    ADD CONSTRAINT exam_grading_runs_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_question_groups
    ADD CONSTRAINT exam_question_groups_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.exam_question_groups
    ADD CONSTRAINT exam_question_groups_tenant_created_by_fkey FOREIGN KEY (tenant_id, created_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.exam_question_groups
    ADD CONSTRAINT exam_question_groups_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_question_options
    ADD CONSTRAINT exam_question_options_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.exam_questions(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_questions
    ADD CONSTRAINT exam_questions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.exam_questions
    ADD CONSTRAINT exam_questions_tenant_created_by_fkey FOREIGN KEY (tenant_id, created_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.exam_questions
    ADD CONSTRAINT exam_questions_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_set_questions
    ADD CONSTRAINT exam_set_questions_exam_set_id_fkey FOREIGN KEY (exam_set_id) REFERENCES public.exam_sets(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_set_questions
    ADD CONSTRAINT exam_set_questions_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.exam_questions(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_set_questions
    ADD CONSTRAINT exam_set_questions_tenant_exam_set_fkey FOREIGN KEY (tenant_id, exam_set_id) REFERENCES public.exam_sets(tenant_id, id);
ALTER TABLE ONLY public.exam_set_questions
    ADD CONSTRAINT exam_set_questions_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_set_questions
    ADD CONSTRAINT exam_set_questions_tenant_question_fkey FOREIGN KEY (tenant_id, question_id) REFERENCES public.exam_questions(tenant_id, id);
ALTER TABLE ONLY public.exam_sets
    ADD CONSTRAINT exam_sets_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.exam_sets
    ADD CONSTRAINT exam_sets_tenant_created_by_fkey FOREIGN KEY (tenant_id, created_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.exam_sets
    ADD CONSTRAINT exam_sets_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.exam_templates
    ADD CONSTRAINT exam_templates_tenant_created_by_fkey FOREIGN KEY (tenant_id, created_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_tenant_created_by_fkey FOREIGN KEY (tenant_id, created_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fee_collection_classes
    ADD CONSTRAINT fee_collection_classes_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fee_collection_classes
    ADD CONSTRAINT fee_collection_classes_collection_id_fkey FOREIGN KEY (collection_id) REFERENCES public.fee_collections(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fee_collection_classes
    ADD CONSTRAINT fee_collection_classes_tenant_class_fkey FOREIGN KEY (tenant_id, class_id) REFERENCES public.classes(tenant_id, id);
ALTER TABLE ONLY public.fee_collection_classes
    ADD CONSTRAINT fee_collection_classes_tenant_collection_fkey FOREIGN KEY (tenant_id, collection_id) REFERENCES public.fee_collections(tenant_id, id);
ALTER TABLE ONLY public.fee_collection_classes
    ADD CONSTRAINT fee_collection_classes_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fee_collection_items
    ADD CONSTRAINT fee_collection_items_collection_id_fkey FOREIGN KEY (collection_id) REFERENCES public.fee_collections(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fee_collection_items
    ADD CONSTRAINT fee_collection_items_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fee_collection_items
    ADD CONSTRAINT fee_collection_items_tenant_collection_fkey FOREIGN KEY (tenant_id, collection_id) REFERENCES public.fee_collections(tenant_id, id);
ALTER TABLE ONLY public.fee_collection_items
    ADD CONSTRAINT fee_collection_items_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fee_collection_items
    ADD CONSTRAINT fee_collection_items_tenant_student_fkey FOREIGN KEY (tenant_id, student_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.fee_collections
    ADD CONSTRAINT fee_collections_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.fee_collections
    ADD CONSTRAINT fee_collections_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.fee_collections
    ADD CONSTRAINT fee_collections_fee_template_id_fkey FOREIGN KEY (fee_template_id) REFERENCES public.fee_templates(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.fee_collections
    ADD CONSTRAINT fee_collections_tenant_class_fkey FOREIGN KEY (tenant_id, class_id) REFERENCES public.classes(tenant_id, id);
ALTER TABLE ONLY public.fee_collections
    ADD CONSTRAINT fee_collections_tenant_created_by_fkey FOREIGN KEY (tenant_id, created_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.fee_collections
    ADD CONSTRAINT fee_collections_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fee_collections
    ADD CONSTRAINT fee_collections_tenant_template_fkey FOREIGN KEY (tenant_id, fee_template_id) REFERENCES public.fee_templates(tenant_id, id);
ALTER TABLE ONLY public.fee_templates
    ADD CONSTRAINT fee_templates_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fee_transactions
    ADD CONSTRAINT fee_transactions_cancelled_by_fkey FOREIGN KEY (cancelled_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.fee_transactions
    ADD CONSTRAINT fee_transactions_collected_by_fkey FOREIGN KEY (collected_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.fee_transactions
    ADD CONSTRAINT fee_transactions_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.fee_collection_items(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fee_transactions
    ADD CONSTRAINT fee_transactions_tenant_cancelled_by_fkey FOREIGN KEY (tenant_id, cancelled_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.fee_transactions
    ADD CONSTRAINT fee_transactions_tenant_collected_by_fkey FOREIGN KEY (tenant_id, collected_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.fee_transactions
    ADD CONSTRAINT fee_transactions_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.fee_transactions
    ADD CONSTRAINT fee_transactions_tenant_item_fkey FOREIGN KEY (tenant_id, item_id) REFERENCES public.fee_collection_items(tenant_id, id);
ALTER TABLE ONLY public.homework_assignment_classes
    ADD CONSTRAINT homework_assignment_classes_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES public.homework_assignments(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.homework_assignment_classes
    ADD CONSTRAINT homework_assignment_classes_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.homework_assignment_classes
    ADD CONSTRAINT homework_assignment_classes_tenant_assignment_fkey FOREIGN KEY (tenant_id, assignment_id) REFERENCES public.homework_assignments(tenant_id, id);
ALTER TABLE ONLY public.homework_assignment_classes
    ADD CONSTRAINT homework_assignment_classes_tenant_class_fkey FOREIGN KEY (tenant_id, class_id) REFERENCES public.classes(tenant_id, id);
ALTER TABLE ONLY public.homework_assignment_classes
    ADD CONSTRAINT homework_assignment_classes_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.homework_assignment_questions
    ADD CONSTRAINT homework_assignment_questions_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES public.homework_assignments(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.homework_assignment_questions
    ADD CONSTRAINT homework_assignment_questions_bank_question_id_fkey FOREIGN KEY (bank_question_id) REFERENCES public.homework_question_bank(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.homework_assignment_questions
    ADD CONSTRAINT homework_assignment_questions_tenant_assignment_fkey FOREIGN KEY (tenant_id, assignment_id) REFERENCES public.homework_assignments(tenant_id, id);
ALTER TABLE ONLY public.homework_assignment_questions
    ADD CONSTRAINT homework_assignment_questions_tenant_bank_fkey FOREIGN KEY (tenant_id, bank_question_id) REFERENCES public.homework_question_bank(tenant_id, id);
ALTER TABLE ONLY public.homework_assignment_questions
    ADD CONSTRAINT homework_assignment_questions_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.homework_assignment_students
    ADD CONSTRAINT homework_assignment_students_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES public.homework_assignments(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.homework_assignment_students
    ADD CONSTRAINT homework_assignment_students_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.homework_assignment_students
    ADD CONSTRAINT homework_assignment_students_tenant_assignment_fkey FOREIGN KEY (tenant_id, assignment_id) REFERENCES public.homework_assignments(tenant_id, id);
ALTER TABLE ONLY public.homework_assignment_students
    ADD CONSTRAINT homework_assignment_students_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.homework_assignment_students
    ADD CONSTRAINT homework_assignment_students_tenant_student_fkey FOREIGN KEY (tenant_id, student_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.homework_assignments
    ADD CONSTRAINT homework_assignments_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.homework_assignments
    ADD CONSTRAINT homework_assignments_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.homework_assignments
    ADD CONSTRAINT homework_assignments_tenant_class_fkey FOREIGN KEY (tenant_id, class_id) REFERENCES public.classes(tenant_id, id);
ALTER TABLE ONLY public.homework_assignments
    ADD CONSTRAINT homework_assignments_tenant_created_by_fkey FOREIGN KEY (tenant_id, created_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.homework_assignments
    ADD CONSTRAINT homework_assignments_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.homework_assignments
    ADD CONSTRAINT homework_assignments_tenant_updated_by_fkey FOREIGN KEY (tenant_id, updated_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.homework_assignments
    ADD CONSTRAINT homework_assignments_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.homework_question_bank
    ADD CONSTRAINT homework_question_bank_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.homework_question_bank
    ADD CONSTRAINT homework_question_bank_tenant_created_by_fkey FOREIGN KEY (tenant_id, created_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.homework_question_bank
    ADD CONSTRAINT homework_question_bank_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.homework_submissions
    ADD CONSTRAINT homework_submissions_assignment_student_id_fkey FOREIGN KEY (assignment_student_id) REFERENCES public.homework_assignment_students(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.homework_submissions
    ADD CONSTRAINT homework_submissions_graded_by_fkey FOREIGN KEY (graded_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.homework_submissions
    ADD CONSTRAINT homework_submissions_submitted_by_fkey FOREIGN KEY (submitted_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.homework_submissions
    ADD CONSTRAINT homework_submissions_tenant_assignment_student_fkey FOREIGN KEY (tenant_id, assignment_student_id) REFERENCES public.homework_assignment_students(tenant_id, id);
ALTER TABLE ONLY public.homework_submissions
    ADD CONSTRAINT homework_submissions_tenant_graded_by_fkey FOREIGN KEY (tenant_id, graded_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.homework_submissions
    ADD CONSTRAINT homework_submissions_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.homework_submissions
    ADD CONSTRAINT homework_submissions_tenant_submitted_by_fkey FOREIGN KEY (tenant_id, submitted_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.mock_exam_students
    ADD CONSTRAINT mock_exam_students_mock_exam_id_fkey FOREIGN KEY (mock_exam_id) REFERENCES public.mock_exams(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.mock_exam_students
    ADD CONSTRAINT mock_exam_students_published_by_fkey FOREIGN KEY (published_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.mock_exam_students
    ADD CONSTRAINT mock_exam_students_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.mock_exam_students
    ADD CONSTRAINT mock_exam_students_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.mock_exam_students
    ADD CONSTRAINT mock_exam_students_tenant_mock_exam_fkey FOREIGN KEY (tenant_id, mock_exam_id) REFERENCES public.mock_exams(tenant_id, id);
ALTER TABLE ONLY public.mock_exam_students
    ADD CONSTRAINT mock_exam_students_tenant_student_fkey FOREIGN KEY (tenant_id, student_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.mock_exams
    ADD CONSTRAINT mock_exams_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.mock_exams
    ADD CONSTRAINT mock_exams_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.mock_exams
    ADD CONSTRAINT mock_exams_exam_set_id_fkey FOREIGN KEY (exam_set_id) REFERENCES public.exam_sets(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.mock_exams
    ADD CONSTRAINT mock_exams_tenant_class_fkey FOREIGN KEY (tenant_id, class_id) REFERENCES public.classes(tenant_id, id);
ALTER TABLE ONLY public.mock_exams
    ADD CONSTRAINT mock_exams_tenant_created_by_fkey FOREIGN KEY (tenant_id, created_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.mock_exams
    ADD CONSTRAINT mock_exams_tenant_exam_set_fkey FOREIGN KEY (tenant_id, exam_set_id) REFERENCES public.exam_sets(tenant_id, id);
ALTER TABLE ONLY public.mock_exams
    ADD CONSTRAINT mock_exams_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_tenant_user_fkey FOREIGN KEY (tenant_id, user_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_tenant_user_fkey FOREIGN KEY (tenant_id, user_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.rooms
    ADD CONSTRAINT rooms_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.rooms
    ADD CONSTRAINT rooms_tenant_branch_fkey FOREIGN KEY (tenant_id, branch_id) REFERENCES public.branches(tenant_id, id);
ALTER TABLE ONLY public.rooms
    ADD CONSTRAINT rooms_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_new_room_id_fkey FOREIGN KEY (new_room_id) REFERENCES public.rooms(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_new_teacher_id_fkey FOREIGN KEY (new_teacher_id) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_old_room_id_fkey FOREIGN KEY (old_room_id) REFERENCES public.rooms(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_old_teacher_id_fkey FOREIGN KEY (old_teacher_id) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_schedule_id_fkey FOREIGN KEY (schedule_id) REFERENCES public.schedules(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_tenant_changed_by_fkey FOREIGN KEY (tenant_id, changed_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_tenant_new_room_fkey FOREIGN KEY (tenant_id, new_room_id) REFERENCES public.rooms(tenant_id, id);
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_tenant_new_teacher_fkey FOREIGN KEY (tenant_id, new_teacher_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_tenant_old_room_fkey FOREIGN KEY (tenant_id, old_room_id) REFERENCES public.rooms(tenant_id, id);
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_tenant_old_teacher_fkey FOREIGN KEY (tenant_id, old_teacher_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.schedule_changes
    ADD CONSTRAINT schedule_changes_tenant_schedule_fkey FOREIGN KEY (tenant_id, schedule_id) REFERENCES public.schedules(tenant_id, id);
ALTER TABLE ONLY public.schedules
    ADD CONSTRAINT schedules_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.schedules
    ADD CONSTRAINT schedules_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.schedules
    ADD CONSTRAINT schedules_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.schedules
    ADD CONSTRAINT schedules_tenant_class_fkey FOREIGN KEY (tenant_id, class_id) REFERENCES public.classes(tenant_id, id);
ALTER TABLE ONLY public.schedules
    ADD CONSTRAINT schedules_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.schedules
    ADD CONSTRAINT schedules_tenant_room_fkey FOREIGN KEY (tenant_id, room_id) REFERENCES public.rooms(tenant_id, id);
ALTER TABLE ONLY public.schedules
    ADD CONSTRAINT schedules_tenant_teacher_fkey FOREIGN KEY (tenant_id, teacher_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.staff_profiles
    ADD CONSTRAINT staff_profiles_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.staff_profiles
    ADD CONSTRAINT staff_profiles_tenant_branch_fkey FOREIGN KEY (tenant_id, branch_id) REFERENCES public.branches(tenant_id, id);
ALTER TABLE ONLY public.staff_profiles
    ADD CONSTRAINT staff_profiles_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.staff_profiles
    ADD CONSTRAINT staff_profiles_tenant_user_fkey FOREIGN KEY (tenant_id, user_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.staff_profiles
    ADD CONSTRAINT staff_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.student_exam_answers
    ADD CONSTRAINT student_exam_answers_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES public.student_exam_attempts(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.student_exam_answers
    ADD CONSTRAINT student_exam_answers_graded_by_fkey FOREIGN KEY (graded_by) REFERENCES public.users(id);
ALTER TABLE ONLY public.student_exam_answers
    ADD CONSTRAINT student_exam_answers_mock_exam_student_id_fkey FOREIGN KEY (mock_exam_student_id) REFERENCES public.mock_exam_students(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.student_exam_answers
    ADD CONSTRAINT student_exam_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.exam_questions(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.student_exam_answers
    ADD CONSTRAINT student_exam_answers_question_option_fkey FOREIGN KEY (question_id, selected_option_id) REFERENCES public.exam_question_options(question_id, id);
ALTER TABLE ONLY public.student_exam_answers
    ADD CONSTRAINT student_exam_answers_selected_option_id_fkey FOREIGN KEY (selected_option_id) REFERENCES public.exam_question_options(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.student_exam_answers
    ADD CONSTRAINT student_exam_answers_tenant_attempt_fkey FOREIGN KEY (tenant_id, attempt_id) REFERENCES public.student_exam_attempts(tenant_id, id);
ALTER TABLE ONLY public.student_exam_answers
    ADD CONSTRAINT student_exam_answers_tenant_graded_by_fkey FOREIGN KEY (tenant_id, graded_by) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.student_exam_answers
    ADD CONSTRAINT student_exam_answers_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.student_exam_answers
    ADD CONSTRAINT student_exam_answers_tenant_mock_exam_student_fkey FOREIGN KEY (tenant_id, mock_exam_student_id) REFERENCES public.mock_exam_students(tenant_id, id);
ALTER TABLE ONLY public.student_exam_answers
    ADD CONSTRAINT student_exam_answers_tenant_question_fkey FOREIGN KEY (tenant_id, question_id) REFERENCES public.exam_questions(tenant_id, id);
ALTER TABLE ONLY public.student_exam_attempts
    ADD CONSTRAINT student_exam_attempts_mock_exam_student_id_fkey FOREIGN KEY (mock_exam_student_id) REFERENCES public.mock_exam_students(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.student_exam_attempts
    ADD CONSTRAINT student_exam_attempts_published_by_fkey FOREIGN KEY (published_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.student_exam_attempts
    ADD CONSTRAINT student_exam_attempts_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.student_exam_attempts
    ADD CONSTRAINT student_exam_attempts_tenant_mock_exam_student_fkey FOREIGN KEY (tenant_id, mock_exam_student_id) REFERENCES public.mock_exam_students(tenant_id, id);
ALTER TABLE ONLY public.student_profiles
    ADD CONSTRAINT student_profiles_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.student_profiles
    ADD CONSTRAINT student_profiles_tenant_user_fkey FOREIGN KEY (tenant_id, user_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.student_profiles
    ADD CONSTRAINT student_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.teacher_profiles
    ADD CONSTRAINT teacher_profiles_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.teacher_profiles
    ADD CONSTRAINT teacher_profiles_tenant_user_fkey FOREIGN KEY (tenant_id, user_id) REFERENCES public.users(tenant_id, id);
ALTER TABLE ONLY public.teacher_profiles
    ADD CONSTRAINT teacher_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
COMMIT;

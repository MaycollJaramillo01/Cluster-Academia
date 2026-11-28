-- Diagnóstico de solo lectura. Revisa los resultados y el ciclo de vida de cada relación
-- antes de corregir datos o crear claves foráneas. No imprime datos personales.
SELECT 'lms_enrollments.person_id' AS relacion, count(*) AS huerfanos
FROM lms_enrollments x LEFT JOIN valux_people p ON p.id = x.person_id
WHERE x.person_id IS NOT NULL AND p.id IS NULL
UNION ALL SELECT 'lms_progress.person_id', count(*)
FROM lms_progress x LEFT JOIN valux_people p ON p.id = x.person_id
WHERE x.person_id IS NOT NULL AND p.id IS NULL
UNION ALL SELECT 'valux_sales.buyer_id', count(*)
FROM valux_sales x LEFT JOIN valux_people p ON p.id = x.buyer_id
WHERE x.buyer_id IS NOT NULL AND p.id IS NULL
UNION ALL SELECT 'valux_sales.seller_id', count(*)
FROM valux_sales x LEFT JOIN valux_people p ON p.id = x.seller_id
WHERE x.seller_id IS NOT NULL AND p.id IS NULL
UNION ALL SELECT 'valux_sales.course_id', count(*)
FROM valux_sales x LEFT JOIN lms_courses c ON c.id = x.course_id
WHERE x.course_id IS NOT NULL AND c.id IS NULL
UNION ALL SELECT 'valux_sales.product_id', count(*)
FROM valux_sales x LEFT JOIN valux_products p ON p.id = x.product_id
WHERE x.product_id IS NOT NULL AND p.id IS NULL
UNION ALL SELECT 'valux_subscriptions.person_id', count(*)
FROM valux_subscriptions x LEFT JOIN valux_people p ON p.id = x.person_id
WHERE x.person_id IS NOT NULL AND p.id IS NULL
UNION ALL SELECT 'valux_subscriptions.plan_id', count(*)
FROM valux_subscriptions x LEFT JOIN valux_plans p ON p.id = x.plan_id
WHERE x.plan_id IS NOT NULL AND p.id IS NULL
UNION ALL SELECT 'automation_jobs.automation_id', count(*)
FROM automation_jobs x LEFT JOIN automations a ON a.id = x.automation_id
WHERE a.id IS NULL
UNION ALL SELECT 'automation_jobs.contact_id', count(*)
FROM automation_jobs x LEFT JOIN contacts c ON c.id = x.contact_id
WHERE c.id IS NULL
ORDER BY relacion;

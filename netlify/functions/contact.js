// Netlify Serverless Function for Contact Form
// Sends notifications to Email (via Resend) and Slack

const SLACK_WEBHOOK_URL = process.env.SLACK_WEBHOOK_URL;
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const NOTIFICATION_EMAIL = process.env.NOTIFICATION_EMAIL || 'hello@opentobetter.com';

exports.handler = async (event, context) => {
    // Only allow POST
    if (event.httpMethod !== 'POST') {
        return {
            statusCode: 405,
            body: JSON.stringify({ error: 'Method not allowed' })
        };
    }

    try {
        const data = JSON.parse(event.body);

        // Validate required fields
        if (!data.company || !data.name || !data.email || !data.phone || !data.project) {
            return {
                statusCode: 400,
                body: JSON.stringify({ error: 'Missing required fields' })
            };
        }

        // Format plan name
        const planNames = {
            'basic': 'Basic (월 250만원)',
            'growth': 'Growth (월 350만원)',
            'scale': 'Scale (월 450만원)',
            'government': '정부과제 UX 패키지 (120만원)',
            'undecided': '아직 미정'
        };

        const budgetNames = {
            'under-500': '500만원 미만',
            '500-1000': '500만원 ~ 1,000만원',
            '1000-2000': '1,000만원 ~ 2,000만원',
            '2000-5000': '2,000만원 ~ 5,000만원',
            'over-5000': '5,000만원 이상',
            'undecided': '협의 필요'
        };

        const referralNames = {
            'search': '검색 (구글, 네이버 등)',
            'referral': '지인 추천',
            'portfolio': '포트폴리오 사이트',
            'social': 'SNS',
            'previous': '이전 협업 경험',
            'other': '기타'
        };

        const formattedData = {
            ...data,
            planName: planNames[data.plan] || data.plan || '미선택',
            budgetName: budgetNames[data.budget] || data.budget || '미선택',
            referralName: referralNames[data.referral] || data.referral || '미선택'
        };

        // Send notifications in parallel
        const promises = [];

        // Slack notification
        if (SLACK_WEBHOOK_URL) {
            promises.push(sendSlackNotification(formattedData));
        }

        // Email notification
        if (RESEND_API_KEY) {
            promises.push(sendEmailNotification(formattedData));
        }

        await Promise.all(promises);

        return {
            statusCode: 200,
            body: JSON.stringify({ success: true, message: 'Form submitted successfully' })
        };

    } catch (error) {
        console.error('Error processing form:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: 'Internal server error' })
        };
    }
};

// Send Slack notification
async function sendSlackNotification(data) {
    const message = {
        blocks: [
            {
                type: "header",
                text: {
                    type: "plain_text",
                    text: "🎉 새로운 상담 문의가 들어왔습니다!",
                    emoji: true
                }
            },
            {
                type: "section",
                fields: [
                    {
                        type: "mrkdwn",
                        text: `*회사명*\n${data.company}`
                    },
                    {
                        type: "mrkdwn",
                        text: `*담당자*\n${data.name}${data.position ? ` (${data.position})` : ''}`
                    }
                ]
            },
            {
                type: "section",
                fields: [
                    {
                        type: "mrkdwn",
                        text: `*이메일*\n${data.email}`
                    },
                    {
                        type: "mrkdwn",
                        text: `*연락처*\n${data.phone}`
                    }
                ]
            },
            {
                type: "section",
                fields: [
                    {
                        type: "mrkdwn",
                        text: `*관심 플랜*\n${data.planName}`
                    },
                    {
                        type: "mrkdwn",
                        text: `*예상 예산*\n${data.budgetName}`
                    }
                ]
            },
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `*프로젝트 개요*\n${data.project}`
                }
            },
            {
                type: "section",
                fields: [
                    {
                        type: "mrkdwn",
                        text: `*유입 경로*\n${data.referralName}`
                    },
                    {
                        type: "mrkdwn",
                        text: `*문의 시간*\n${new Date(data.timestamp).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}`
                    }
                ]
            },
            {
                type: "divider"
            },
            {
                type: "actions",
                elements: [
                    {
                        type: "button",
                        text: {
                            type: "plain_text",
                            text: "📧 이메일 보내기",
                            emoji: true
                        },
                        url: `mailto:${data.email}?subject=[OTB] ${data.company} 상담 관련 안내드립니다`
                    }
                ]
            }
        ]
    };

    const response = await fetch(SLACK_WEBHOOK_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(message)
    });

    if (!response.ok) {
        throw new Error(`Slack notification failed: ${response.status}`);
    }

    return response;
}

// Send Email notification using Resend
async function sendEmailNotification(data) {
    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #FE7628; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
        .content { background: #f9f9f9; padding: 20px; border-radius: 0 0 8px 8px; }
        .field { margin-bottom: 15px; }
        .label { font-weight: 600; color: #666; font-size: 12px; text-transform: uppercase; margin-bottom: 4px; }
        .value { color: #333; }
        .project { background: white; padding: 15px; border-radius: 4px; border-left: 3px solid #FE7628; }
        .footer { margin-top: 20px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1 style="margin: 0; font-size: 20px;">🎉 새로운 상담 문의</h1>
        </div>
        <div class="content">
            <div class="field">
                <div class="label">회사명</div>
                <div class="value">${data.company}</div>
            </div>
            <div class="field">
                <div class="label">담당자</div>
                <div class="value">${data.name}${data.position ? ` (${data.position})` : ''}</div>
            </div>
            <div class="field">
                <div class="label">이메일</div>
                <div class="value"><a href="mailto:${data.email}">${data.email}</a></div>
            </div>
            <div class="field">
                <div class="label">연락처</div>
                <div class="value">${data.phone}</div>
            </div>
            <div class="field">
                <div class="label">관심 플랜</div>
                <div class="value">${data.planName}</div>
            </div>
            <div class="field">
                <div class="label">예상 예산</div>
                <div class="value">${data.budgetName}</div>
            </div>
            <div class="field">
                <div class="label">프로젝트 개요</div>
                <div class="project">${data.project.replace(/\n/g, '<br>')}</div>
            </div>
            <div class="field">
                <div class="label">유입 경로</div>
                <div class="value">${data.referralName}</div>
            </div>
            <div class="footer">
                문의 시간: ${new Date(data.timestamp).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}
            </div>
        </div>
    </div>
</body>
</html>
    `;

    const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${RESEND_API_KEY}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            from: 'OTB Contact <contact@opentobetter.com>',
            to: [NOTIFICATION_EMAIL],
            subject: `[OTB 상담문의] ${data.company} - ${data.name}`,
            html: htmlContent
        })
    });

    if (!response.ok) {
        const error = await response.text();
        throw new Error(`Email notification failed: ${response.status} - ${error}`);
    }

    return response;
}
